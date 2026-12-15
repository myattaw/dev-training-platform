package com.pracstack.shipping.carrier;

// BEGIN EDITABLE: imports
import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
// END EDITABLE: imports
import org.springframework.stereotype.Component;

/** Calls the carrier's rate API over HTTP. */
@Component
public class CarrierClient {
    private final FakeCarrier carrier;
    private final HttpClient http;

    public CarrierClient(FakeCarrier carrier) {
        this.carrier = carrier;
        // BEGIN EDITABLE: carrier-connect-timeout
        this.http = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                // Give up on a connection the carrier does not accept within 300 ms.
                .connectTimeout(Duration.ofMillis(300))
                .build();
        // END EDITABLE: carrier-connect-timeout
    }

    /**
     * Asks the carrier for a rate. {@code timeout} is how long this attempt may take.
     * Throws CarrierException when the carrier gives no usable answer.
     */
    public CarrierQuote fetchQuote(String zip, int weightKg, Duration timeout) {
        // BEGIN EDITABLE: carrier-response-timeout
        HttpRequest request = HttpRequest.newBuilder(carrier.rateUri(zip, weightKg))
                .header("Accept", "application/json")
                // Connect plus waiting for the response headers: at most this attempt's time.
                .timeout(Duration.ofMillis(300))
                .GET()
                .build();
        // END EDITABLE: carrier-response-timeout
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new CarrierException("the carrier answered HTTP " + response.statusCode());
            }
            return CarrierQuote.parse(response.body());
        } catch (IOException e) {
            // HttpTimeoutException and HttpConnectTimeoutException are IOExceptions too.
            throw new CarrierException("the carrier call failed: " + e, e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new CarrierException("interrupted while calling the carrier", e);
        }
    }
}
