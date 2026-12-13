package com.pracstack.shipping.carrier;

/** The carrier gave no usable rate: a timeout, a dropped connection or an error status (provided). */
public class CarrierException extends RuntimeException {
    public CarrierException(String message) {
        super(message);
    }

    public CarrierException(String message, Throwable cause) {
        super(message, cause);
    }
}
