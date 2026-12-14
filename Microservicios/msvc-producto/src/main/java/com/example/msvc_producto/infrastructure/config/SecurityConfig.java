package com.example.msvc_producto.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

/**
 * Resource Server JWT for A-03 / REQ-08..REQ-10. Public catalog reads remain
 * anonymous; product writes require role and company checks, categories allow
 * controlled entrepreneur requests (PENDIENTE) with admin approval, company
 * writes require admin/contact ownership, and Actuator metrics are restricted
 * to administrators.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Value("${jwt.secret}")
    private String jwtSecret;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/actuator/metrics", "/actuator/metrics/**")
                        .hasAuthority("ROLE_ADMIN")
                        .requestMatchers("/actuator/**").denyAll()
                        .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/api-docs/**", "/v3/api-docs/**").hasAuthority("ROLE_ADMIN")
                        // Ids de productos por empresa (T07): uso interno de autorización, nunca anónimo
                        .requestMatchers(HttpMethod.GET, "/api/productos/empresa/*/ids").authenticated()
                        // Solicitudes y aprobación de categorías (REQ-08 / REQ-09)
                        .requestMatchers(HttpMethod.GET, "/api/categorias/pendientes",
                                "/api/categorias/mis-solicitudes", "/api/categorias/disponibles").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/categorias/*/aprobar",
                                "/api/categorias/*/rechazar").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/productos", "/api/categorias", "/api/empresas").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/productos/*", "/api/categorias/*", "/api/empresas/*",
                                "/api/empresas/*/contacto").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/productos/*", "/api/categorias/*", "/api/empresas/*").authenticated()
                        .anyRequest().permitAll()
                )
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())))
                .build();
    }

    @Bean
    public JwtDecoder jwtDecoder() {
        SecretKeySpec key = new SecretKeySpec(
                jwtSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        return NimbusJwtDecoder.withSecretKey(key)
                .macAlgorithm(MacAlgorithm.HS256)
                .build();
    }

    /** Conserva las autoridades ROLE_* emitidas por el servicio de autenticaciÃ³n. */
    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter authoritiesConverter = new JwtGrantedAuthoritiesConverter();
        authoritiesConverter.setAuthorityPrefix("");
        authoritiesConverter.setAuthoritiesClaimName("scope");

        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(authoritiesConverter);
        return converter;
    }

}
