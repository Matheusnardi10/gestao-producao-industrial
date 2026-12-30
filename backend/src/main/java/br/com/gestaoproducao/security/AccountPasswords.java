package br.com.gestaoproducao.security;

import java.nio.charset.StandardCharsets;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/** Política de criação de senhas. O limite em bytes evita truncamento pelo BCrypt. */
public final class AccountPasswords {
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(12);

    public String hash(String password) {
        if (password == null || password.isBlank() ||
                password.codePointCount(0, password.length()) < 12 ||
                password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new IllegalArgumentException("A senha deve ter pelo menos 12 caracteres e no máximo 72 bytes UTF-8.");
        }
        return encoder.encode(password);
    }

    public boolean matches(String password, String hash) {
        if (password == null || hash == null ||
                password.getBytes(StandardCharsets.UTF_8).length > 72) {
            return false;
        }
        return encoder.matches(password, hash);
    }
}
