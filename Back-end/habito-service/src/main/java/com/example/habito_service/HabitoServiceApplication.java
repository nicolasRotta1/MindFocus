package com.example.habito_service;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;

import java.time.Clock;
import java.time.ZoneId;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class HabitoServiceApplication {

	@Bean
	public Clock clock(@Value("${mindfocus.fuso:America/Sao_Paulo}") String fuso) {
		return Clock.system(ZoneId.of(fuso));
	}

	@Bean
	public Jackson2ObjectMapperBuilderCustomizer jsonCustomizer() {
		return builder -> builder.serializationInclusion(JsonInclude.Include.NON_NULL);
	}

	public static void main(String[] args) {
		SpringApplication.run(HabitoServiceApplication.class, args);
	}

}
