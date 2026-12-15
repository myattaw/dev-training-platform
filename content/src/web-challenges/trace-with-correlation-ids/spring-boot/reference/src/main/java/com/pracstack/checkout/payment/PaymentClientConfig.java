package com.pracstack.checkout.payment;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.tracing.CorrelationId;
import java.io.IOException;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpRequest;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
// END EDITABLE: imports

/** The HTTP client the checkout uses to call other services (here: the payment service). */
@Configuration
public class PaymentClientConfig {

    @Bean
    public RestClient paymentRestClient(@Value("${server.port:8080}") int port) {
        SimpleClientHttpRequestFactory requests = new SimpleClientHttpRequestFactory();
        requests.setConnectTimeout(2000);
        requests.setReadTimeout(5000);
        return RestClient.builder()
                .baseUrl("http://127.0.0.1:" + port)
                .requestFactory(requests)
                .requestInterceptor(this::outgoing)
                .build();
    }

    /** Runs for every outgoing request of this client, on the thread of the request that makes the call. */
    private ClientHttpResponse outgoing(HttpRequest request, byte[] body, ClientHttpRequestExecution execution)
            throws IOException {
        // BEGIN EDITABLE: propagate-correlation-header
        String correlationId = MDC.get(CorrelationId.MDC_KEY);
        if (correlationId != null) {
            request.getHeaders().set(CorrelationId.HEADER, correlationId);
        }
        return execution.execute(request, body);
        // END EDITABLE: propagate-correlation-header
    }
}
