package com.pracstack.partners.config;

import com.pracstack.partners.security.BearerAuthInterceptor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
    private final BearerAuthInterceptor bearerAuth;

    public WebConfig(BearerAuthInterceptor bearerAuth) {
        this.bearerAuth = bearerAuth;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // Every API endpoint except the public health check and the read-only diagnostics.
        registry.addInterceptor(bearerAuth)
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/health", "/api/_diagnostics/**");
    }
}
