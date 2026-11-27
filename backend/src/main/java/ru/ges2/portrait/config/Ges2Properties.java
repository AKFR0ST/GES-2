package ru.ges2.portrait.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "ges2")
public class Ges2Properties {

  private final Admin admin = new Admin();
  private final Cookie cookie = new Cookie();
  private final Seed seed = new Seed();

  public Admin getAdmin() {
    return admin;
  }

  public Cookie getCookie() {
    return cookie;
  }

  public Seed getSeed() {
    return seed;
  }

  public static class Admin {
    private String username = "marketer";
    private String password = "changeme";

    public String getUsername() {
      return username;
    }

    public void setUsername(String username) {
      this.username = username;
    }

    public String getPassword() {
      return password;
    }

    public void setPassword(String password) {
      this.password = password;
    }
  }

  public static class Cookie {
    private String name = "GES2_VISITOR_ID";
    private boolean secure = false;
    private String sameSite = "Lax";
    private int maxAgeSeconds = 60 * 60 * 24 * 365;

    public String getName() {
      return name;
    }

    public void setName(String name) {
      this.name = name;
    }

    public boolean isSecure() {
      return secure;
    }

    public void setSecure(boolean secure) {
      this.secure = secure;
    }

    public String getSameSite() {
      return sameSite;
    }

    public void setSameSite(String sameSite) {
      this.sameSite = sameSite;
    }

    public int getMaxAgeSeconds() {
      return maxAgeSeconds;
    }

    public void setMaxAgeSeconds(int maxAgeSeconds) {
      this.maxAgeSeconds = maxAgeSeconds;
    }
  }

  public static class Seed {
    private boolean enabled = true;

    public boolean isEnabled() {
      return enabled;
    }

    public void setEnabled(boolean enabled) {
      this.enabled = enabled;
    }
  }
}
