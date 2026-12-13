package com.pracstack.partners.security;

import java.util.Map;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Decodes the header and payload parts of a token: base64url, then a JSON object. */
public final class JwtJson {
    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private JwtJson() {}

    /** The JSON object in a token part. Throws InvalidTokenException if it is not base64url JSON object. */
    @SuppressWarnings("unchecked")
    public static Map<String, Object> decodeObject(String part) {
        byte[] json = Base64Url.decode(part);
        try {
            Object value = MAPPER.readValue(json, Object.class);
            if (value instanceof Map<?, ?> map) {
                return (Map<String, Object>) map;
            }
        } catch (JacksonException e) {
            // fall through
        }
        throw new InvalidTokenException("A token part is not a JSON object.");
    }
}
