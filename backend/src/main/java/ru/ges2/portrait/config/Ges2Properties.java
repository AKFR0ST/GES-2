package ru.ges2.portrait.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "ges2")
public class Ges2Properties {

  private final Admin admin = new Admin();
  private final Cookie cookie = new Cookie();
  private final Seed seed = new Seed();
  private final Canvas canvas = new Canvas();

  public Admin getAdmin() {
    return admin;
  }

  public Cookie getCookie() {
    return cookie;
  }

  public Seed getSeed() {
    return seed;
  }

  public Canvas getCanvas() {
    return canvas;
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

  /**
   * Collective canvas aggregates. Normal mode raises the small-group threshold; contest demo
   * ({@code artificialData=true}) is explicitly labeled and may use a lower threshold.
   */
  public static class Canvas {
    /** Hide/merge category and action buckets below this count in normal mode. */
    private int smallGroupThreshold = 5;

    /** Lower threshold allowed only when artificialData is true (contest demo). */
    private int demoSmallGroupThreshold = 1;

    /**
     * When true, response is labeled ARTIFICIAL (synthetic/demo pipeline). Does not invent
     * physical visits; digital interactions remain digital.
     */
    private boolean artificialData = false;

    public int getSmallGroupThreshold() {
      return smallGroupThreshold;
    }

    public void setSmallGroupThreshold(int smallGroupThreshold) {
      this.smallGroupThreshold = smallGroupThreshold;
    }

    public int getDemoSmallGroupThreshold() {
      return demoSmallGroupThreshold;
    }

    public void setDemoSmallGroupThreshold(int demoSmallGroupThreshold) {
      this.demoSmallGroupThreshold = demoSmallGroupThreshold;
    }

    public boolean isArtificialData() {
      return artificialData;
    }

    public void setArtificialData(boolean artificialData) {
      this.artificialData = artificialData;
    }

    public int activeThreshold() {
      return artificialData ? demoSmallGroupThreshold : smallGroupThreshold;
    }
  }
}
