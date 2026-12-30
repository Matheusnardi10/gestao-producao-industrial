package br.com.gestaoproducao.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;

/** Signed, short-lived bearer tokens. No passwords, roles or personal names in the payload. */
public final class JwtTokens {
    public static final String ISSUER = "gestao-producao-industrial";
    public static final String AUDIENCE = "gestao-producao-industrial-api";
    public static final Duration TTL = Duration.ofMinutes(30);
    private final JwtEncoder encoder;
    private final Clock clock;

    public JwtTokens(JwtEncoder encoder, Clock clock) {
        this.encoder = encoder; this.clock = clock;
    }

    public static SecretKey signingKey(String base64) {
        byte[] bytes;
        try { bytes = Base64.getDecoder().decode(base64 == null ? "" : base64); }
        catch (IllegalArgumentException ex) { throw invalidKey(); }
        if (bytes.length < 32) throw invalidKey();
        return new SecretKeySpec(bytes, "HmacSHA256");
    }
    private static IllegalStateException invalidKey() {
        return new IllegalStateException("Defina APP_JWT_SECRET com uma chave aleatória Base64 de pelo menos 32 bytes.");
    }

    public static JwtEncoder encoder(SecretKey key) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }
    public static JwtDecoder decoder(SecretKey key, Clock clock) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        JwtTimestampValidator timestamps = new JwtTimestampValidator(Duration.ZERO);
        timestamps.setClock(clock);
        OAuth2TokenValidator<Jwt> claims = jwt -> {
            Instant now = clock.instant();
            boolean valid = jwt.getIssuedAt() != null && jwt.getExpiresAt() != null
                && !jwt.getIssuedAt().isAfter(now)
                && now.isBefore(jwt.getExpiresAt())
                && jwt.getExpiresAt().isAfter(jwt.getIssuedAt())
                && !jwt.getExpiresAt().isAfter(jwt.getIssuedAt().plus(TTL))
                && jwt.getAudience() != null && jwt.getAudience().contains(AUDIENCE)
                && version(jwt) >= 0
                && jwt.getId() != null && !jwt.getId().isBlank();
            try { UUID.fromString(jwt.getSubject()); }
            catch (IllegalArgumentException | NullPointerException ex) { valid = false; }
            return valid ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
        };
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(timestamps,
                new JwtIssuerValidator(ISSUER), claims));
        return decoder;
    }

    public record Issued(String accessToken, Instant expiresAt) {}
    public static long version(Jwt jwt) {
        Object value = jwt.getClaim("ver");
        return value instanceof Long l && l >= 0 ? l : value instanceof Integer i && i >= 0 ? i.longValue() : -1;
    }
    public Issued issue(UUID userId) { return issue(userId, 0); }
    public Issued issue(UUID userId, long version) {
        Instant now = clock.instant().truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        Instant expiresAt = now.plus(TTL);
        JwtClaimsSet claims = JwtClaimsSet.builder().issuer(ISSUER).audience(List.of(AUDIENCE))
            .subject(userId.toString()).issuedAt(now).expiresAt(expiresAt)
            .id(UUID.randomUUID().toString()).claim("ver", version).build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).type("JWT").build();
        return new Issued(encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue(), expiresAt);
    }
}
