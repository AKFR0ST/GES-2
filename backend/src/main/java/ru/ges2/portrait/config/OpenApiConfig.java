package ru.ges2.portrait.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

  @Bean
  public OpenAPI portraitOpenApi() {
    return new OpenAPI()
        .info(
            new Info()
                .title("GES-2 Living Portrait API")
                .description(
                    "Hackathon prototype — Stage 2: anonymous visitor, catalog, activities, stats")
                .version("0.2.0"));
  }
}
