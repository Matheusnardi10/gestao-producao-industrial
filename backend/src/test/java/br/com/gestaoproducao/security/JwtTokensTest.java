package br.com.gestaoproducao.security;

import java.security.SecureRandom;
import java.time.*;
import java.util.*;
import javax.crypto.SecretKey;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import static org.junit.jupiter.api.Assertions.*;

class JwtTokensTest {
    private final Instant now=Instant.parse("2026-12-29T12:00:00Z");
    private final Clock clock=Clock.fixed(now,ZoneOffset.UTC);
    private final SecretKey key=randomKey();
    private static SecretKey randomKey() {
        byte[] bytes=new byte[32]; new SecureRandom().nextBytes(bytes);
        return JwtTokens.signingKey(Base64.getEncoder().encodeToString(bytes));
    }
    @Test void requiresStrongExternalKey() {
        assertThrows(IllegalStateException.class,()->JwtTokens.signingKey(""));
        assertThrows(IllegalStateException.class,()->JwtTokens.signingKey("???"));
        assertThrows(IllegalStateException.class,()->JwtTokens.signingKey("YWJj"));
    }
    @Test void signedTokenRoundTripHasExpectedClaims() {
        UUID id=UUID.randomUUID();
        var issued=new JwtTokens(JwtTokens.encoder(key),clock).issue(id);
        Jwt jwt=JwtTokens.decoder(key,clock).decode(issued.accessToken());
        assertEquals(id.toString(),jwt.getSubject());
        assertEquals(now.plusSeconds(1800),jwt.getExpiresAt());
        assertEquals(issued.expiresAt(),jwt.getExpiresAt());
        assertEquals(List.of(JwtTokens.AUDIENCE),jwt.getAudience());
        assertFalse(jwt.hasClaim("password"));
        assertFalse(jwt.hasClaim("role"));
    }
    @Test void rejectsExpiredTokenAtBoundary() {
        String token=new JwtTokens(JwtTokens.encoder(key),clock).issue(UUID.randomUUID()).accessToken();
        assertThrows(JwtException.class,()->JwtTokens.decoder(key,Clock.fixed(now.plusSeconds(1800),ZoneOffset.UTC)).decode(token));
    }
    @Test void rejectsDifferentSigningKeyAndAlteredSignature() {
        String token=new JwtTokens(JwtTokens.encoder(key),clock).issue(UUID.randomUUID()).accessToken();
        assertThrows(JwtException.class,()->JwtTokens.decoder(randomKey(),clock).decode(token));
        String[] parts=token.split("\\.");
        parts[2]=(parts[2].charAt(0)=='A'?"B":"A")+parts[2].substring(1);
        assertThrows(JwtException.class,()->JwtTokens.decoder(key,clock).decode(String.join(".",parts)));
    }
    @Test void rejectsWrongAudienceAndIssuer() {
        assertThrows(JwtException.class,()->JwtTokens.decoder(key,clock).decode(custom("wrong",JwtTokens.AUDIENCE,true)));
        assertThrows(JwtException.class,()->JwtTokens.decoder(key,clock).decode(custom(JwtTokens.ISSUER,"wrong",true)));
    }
    @Test void rejectsMissingExpiration() {
        assertThrows(JwtException.class,()->JwtTokens.decoder(key,clock).decode(custom(JwtTokens.ISSUER,JwtTokens.AUDIENCE,false)));
    }
    private String custom(String issuer,String audience,boolean withExpiry) {
        var builder=JwtClaimsSet.builder().issuer(issuer).audience(List.of(audience)).
            subject(UUID.randomUUID().toString()).issuedAt(now).id(UUID.randomUUID().toString()).claim("ver",0L);
        if(withExpiry) builder.expiresAt(now.plusSeconds(1800));
        return JwtTokens.encoder(key).encode(JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(),builder.build())).getTokenValue();
    }
}
