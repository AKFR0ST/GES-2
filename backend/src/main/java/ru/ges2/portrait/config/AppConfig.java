package ru.ges2.portrait.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(Ges2Properties.class)
public class AppConfig {}
