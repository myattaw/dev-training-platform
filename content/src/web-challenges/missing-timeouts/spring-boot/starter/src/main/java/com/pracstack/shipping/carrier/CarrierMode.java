package com.pracstack.shipping.carrier;

/** How the fake carrier behaves (provided). See {@link FakeCarrier}. */
public enum CarrierMode {
    HEALTHY,
    SLOW,
    HANGING,
    FAILING,
    UNREACHABLE
}
