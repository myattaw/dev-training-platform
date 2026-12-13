package com.pracstack.reports.reports;

/** The report could not be computed (answered with 503 Service Unavailable). */
public class ReportUnavailableException extends RuntimeException {
    public ReportUnavailableException(String message) {
        super(message);
    }
}
