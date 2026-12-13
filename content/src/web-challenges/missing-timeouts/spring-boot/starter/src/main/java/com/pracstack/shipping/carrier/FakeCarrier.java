package com.pracstack.shipping.carrier;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URI;
import java.nio.channels.SocketChannel;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.stereotype.Component;

/**
 * The fake ParcelCo rate API (provided, read-only). A real HTTP server on a local
 * port picked at startup, so the carrier client makes real HTTP calls over real
 * TCP connections. The mode decides how it behaves:
 *
 * <ul>
 *   <li>HEALTHY: answers 200 with a rate in about 20 ms.</li>
 *   <li>SLOW: a busy day; answers 200 after 450 ms.</li>
 *   <li>HANGING: accepts the connection, reads the request and never answers (the
 *       fake drops the connection after 2 s so the tests finish; the real
 *       carrier hung for minutes).</li>
 *   <li>FAILING: answers 503 Service Unavailable at once.</li>
 *   <li>UNREACHABLE: the carrier's address stops completing TCP connections (a
 *       listening socket whose accept queue is full: the connect hangs).</li>
 * </ul>
 *
 * The rate is 6.25 + 2.75 per kg + 0.50 x the first digit of the ZIP code.
 */
@Component
public class FakeCarrier implements DisposableBean {
    private static final Logger log = LoggerFactory.getLogger("carrier");
    private static final Pattern ZIP = Pattern.compile("zip=(\\d{5})");
    private static final Pattern WEIGHT = Pattern.compile("weightKg=(\\d+)");

    private final ServerSocket server;
    private final ServerSocket unreachable;
    private final List<SocketChannel> backlogFillers = new ArrayList<>();
    private final ExecutorService connections = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "fake-carrier");
        t.setDaemon(true);
        return t;
    });
    private final AtomicInteger requests = new AtomicInteger();
    private volatile CarrierMode mode = CarrierMode.HEALTHY;

    public FakeCarrier() throws IOException {
        InetAddress loopback = InetAddress.getLoopbackAddress();
        server = new ServerSocket(0, 50, loopback);
        // A listening socket that never accepts, with its accept queue filled up:
        // Linux then drops new connection attempts, so a connect waits until it times out.
        unreachable = new ServerSocket(0, 1, loopback);
        for (int i = 0; i < 4; i++) {
            SocketChannel filler = SocketChannel.open();
            filler.configureBlocking(false);
            filler.connect(new InetSocketAddress(loopback, unreachable.getLocalPort()));
            backlogFillers.add(filler);
        }
        Thread acceptor = new Thread(this::acceptLoop, "fake-carrier-acceptor");
        acceptor.setDaemon(true);
        acceptor.start();
        log.info("Fake carrier listening on 127.0.0.1:{}", server.getLocalPort());
    }

    /** The URI of a rate request. In UNREACHABLE mode it points at an address that never accepts connections. */
    public URI rateUri(String zip, int weightKg) {
        int port = mode == CarrierMode.UNREACHABLE ? unreachable.getLocalPort() : server.getLocalPort();
        return URI.create("http://127.0.0.1:" + port + "/rates?zip=" + zip + "&weightKg=" + weightKg);
    }

    public CarrierMode mode() {
        return mode;
    }

    public void setMode(CarrierMode mode) {
        this.mode = mode;
        log.info("Carrier mode is now {}", mode);
    }

    /** How many rate requests the carrier has received so far. */
    public int requestCount() {
        return requests.get();
    }

    /** The carrier's rate for a parcel. */
    public static BigDecimal rate(String zip, int weightKg) {
        return new BigDecimal("6.25")
                .add(new BigDecimal("2.75").multiply(BigDecimal.valueOf(weightKg)))
                .add(new BigDecimal("0.50").multiply(BigDecimal.valueOf(zip.charAt(0) - '0')));
    }

    private void acceptLoop() {
        while (!server.isClosed()) {
            try {
                Socket socket = server.accept();
                connections.execute(() -> handle(socket));
            } catch (IOException e) {
                return;
            }
        }
    }

    private void handle(Socket socket) {
        try (socket) {
            socket.setSoTimeout(5000);
            String requestLine = readRequestHead(socket.getInputStream());
            if (requestLine == null) return;
            requests.incrementAndGet();
            CarrierMode now = mode;
            log.info("{} -> mode {}", requestLine, now);
            OutputStream out = socket.getOutputStream();
            switch (now) {
                case HEALTHY -> {
                    Thread.sleep(20);
                    respond(out, 200, rateBody(requestLine));
                }
                case SLOW -> {
                    Thread.sleep(450);
                    respond(out, 200, rateBody(requestLine));
                }
                case FAILING -> respond(out, 503, "{\"error\":\"Service Unavailable\"}");
                case HANGING, UNREACHABLE -> Thread.sleep(2000);
            }
        } catch (IOException | InterruptedException e) {
            // The client gave up (closed the connection): nothing to do.
        }
    }

    private static String rateBody(String requestLine) {
        Matcher zip = ZIP.matcher(requestLine);
        Matcher weight = WEIGHT.matcher(requestLine);
        if (!zip.find() || !weight.find()) return "{\"error\":\"zip and weightKg are required\"}";
        BigDecimal amount = rate(zip.group(1), Integer.parseInt(weight.group(1)));
        return "{\"carrier\":\"ParcelCo\",\"currency\":\"USD\",\"amount\":" + amount.toPlainString() + "}";
    }

    private static void respond(OutputStream out, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        String head = "HTTP/1.1 " + status + (status == 200 ? " OK" : " Service Unavailable") + "\r\n"
                + "Content-Type: application/json\r\nContent-Length: " + bytes.length + "\r\nConnection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.US_ASCII));
        out.write(bytes);
        out.flush();
    }

    /** Reads the request line and headers; returns the request line, or null if the client closed early. */
    private static String readRequestHead(InputStream in) throws IOException {
        StringBuilder head = new StringBuilder();
        int b;
        while ((b = in.read()) != -1) {
            head.append((char) b);
            if (head.length() >= 4 && head.lastIndexOf("\r\n\r\n") == head.length() - 4) {
                int end = head.indexOf("\r\n");
                return head.substring(0, end);
            }
            if (head.length() > 16_384) return null;
        }
        return null;
    }

    @Override
    public void destroy() throws IOException {
        server.close();
        unreachable.close();
        for (SocketChannel filler : backlogFillers) filler.close();
        connections.shutdownNow();
    }
}
