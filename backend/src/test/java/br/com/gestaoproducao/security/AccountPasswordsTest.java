package br.com.gestaoproducao.security;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AccountPasswordsTest {
    private final AccountPasswords passwords = new AccountPasswords();

    @Test void hashesWithRandomSaltAndVerifies() {
        String input = "Credencial de teste 123!";
        String first = passwords.hash(input);
        String second = passwords.hash(input);
        assertNotEquals(input, first);
        assertNotEquals(first, second);
        assertTrue(first.startsWith("$2a$12$"));
        assertEquals(60, first.length());
        assertTrue(passwords.matches(input, first));
        assertFalse(passwords.matches("credencial incorreta", first));
    }

    @Test void rejectsShortBlankAndOverlongPasswords() {
        assertThrows(IllegalArgumentException.class, () -> passwords.hash(null));
        assertThrows(IllegalArgumentException.class, () -> passwords.hash(" ".repeat(12)));
        assertThrows(IllegalArgumentException.class, () -> passwords.hash("curta"));
        assertThrows(IllegalArgumentException.class, () -> passwords.hash("é".repeat(37)));
        assertFalse(passwords.matches("é".repeat(37), null));
    }

    @Test void acceptsUtf8AtByteBoundaryWithoutTruncation() {
        String input = "é".repeat(36);
        String hash = passwords.hash(input);
        assertTrue(passwords.matches(input, hash));
        assertFalse(passwords.matches(input+"x", hash));
    }
}
