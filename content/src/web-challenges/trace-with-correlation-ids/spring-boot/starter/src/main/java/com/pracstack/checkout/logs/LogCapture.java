package com.pracstack.checkout.logs;

import ch.qos.logback.classic.LoggerContext;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.AppenderBase;
import com.pracstack.checkout.tracing.CorrelationId;
import jakarta.annotation.PostConstruct;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * An in-memory log store (provided, read-only), like the log search of a real platform. A
 * Logback appender on the root logger keeps the lines of the application's loggers (`checkout`,
 * `payment-service` and `com.pracstack...`) with the MDC value under "correlationId" at the
 * moment the line was logged. Read it through GET /api/_diagnostics/logs.
 */
@Component
public class LogCapture extends AppenderBase<ILoggingEvent> {

    /** One captured log line; `correlationId` is null when the logging context had none. */
    public record Line(long sequence, String logger, String level, String message, String correlationId,
            String thread) {
    }

    private static final int MAX_LINES = 5000;

    private final List<Line> lines = new ArrayList<>();
    private long sequence;

    @PostConstruct
    void attach() {
        LoggerContext context = (LoggerContext) LoggerFactory.getILoggerFactory();
        setContext(context);
        setName("in-memory-log-capture");
        start();
        context.getLogger(Logger.ROOT_LOGGER_NAME).addAppender(this);
    }

    @Override
    protected void append(ILoggingEvent event) {
        String logger = event.getLoggerName();
        if (!logger.equals("checkout") && !logger.equals("payment-service") && !logger.startsWith("com.pracstack")) {
            return;
        }
        String id = event.getMDCPropertyMap().get(CorrelationId.MDC_KEY);
        synchronized (lines) {
            lines.add(new Line(sequence++, logger, event.getLevel().toString(), event.getFormattedMessage(), id,
                    event.getThreadName()));
            if (lines.size() > MAX_LINES) {
                lines.remove(0);
            }
        }
    }

    /** The sequence number the next captured line will get. */
    public long nextSequence() {
        synchronized (lines) {
            return sequence;
        }
    }

    public List<Line> find(Predicate<Line> filter) {
        synchronized (lines) {
            return lines.stream().filter(filter).toList();
        }
    }
}
