package ru.ges2.portrait.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import ru.ges2.portrait.security.SameOriginMutationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

  @Bean
  SecurityFilterChain securityFilterChain(
      HttpSecurity http, SameOriginMutationFilter sameOriginMutationFilter) throws Exception {
    http.csrf(AbstractHttpConfigurer::disable)
        .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(
            auth ->
                auth.requestMatchers(
                        "/api/admin/**",
                        "/api/analytics/**",
                        "/api/import/**",
                        "/api/crm/**",
                        "/api/recommendations/**")
                    .hasRole("MARKETER")
                    .requestMatchers(
                        HttpMethod.GET,
                        "/api/events/**",
                        "/api/artworks/**",
                        "/api/health",
                        "/api/capabilities",
                        "/api/canvas",
                        "/api/canvas/**")
                    .permitAll()
                    .requestMatchers(
                        "/api/visitor/**", "/api/consents", "/api/activities", "/api/visits/**")
                    .permitAll()
                    .requestMatchers("/api/v3/api-docs/**", "/api/swagger-ui/**", "/api/swagger-ui.html")
                    .permitAll()
                    .requestMatchers("/actuator/health", "/actuator/health/**")
                    .permitAll()
                    .anyRequest()
                    .permitAll())
        .httpBasic(Customizer.withDefaults())
        .addFilterAfter(sameOriginMutationFilter, BasicAuthenticationFilter.class);
    return http.build();
  }

  @Bean
  UserDetailsService userDetailsService(Ges2Properties properties, PasswordEncoder passwordEncoder) {
    return new InMemoryUserDetailsManager(
        User.builder()
            .username(properties.getAdmin().getUsername())
            .password(passwordEncoder.encode(properties.getAdmin().getPassword()))
            .roles("MARKETER")
            .build());
  }

  @Bean
  PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder();
  }
}
