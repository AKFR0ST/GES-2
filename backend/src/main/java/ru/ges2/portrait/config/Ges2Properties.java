package ru.ges2.portrait.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "ges2")
public class Ges2Properties {

  private final Admin admin = new Admin();
  private final Cookie cookie = new Cookie();
  private final Seed seed = new Seed();
  private final Canvas canvas = new Canvas();
  private final Geofence geofence = new Geofence();
  private final DemoCheckin demoCheckin = new DemoCheckin();
  private final ImportConfig importConfig = new ImportConfig();
  private final Analytics analytics = new Analytics();
  private final GigaChat gigaChat = new GigaChat();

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

  public Geofence getGeofence() {
    return geofence;
  }

  public DemoCheckin getDemoCheckin() {
    return demoCheckin;
  }

  public ImportConfig getImportConfig() {
    return importConfig;
  }

  public Analytics getAnalytics() {
    return analytics;
  }

  public GigaChat getGigaChat() {
    return gigaChat;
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

    /**
     * When true, seeds a labeled ARTIFICIAL multi-day scenario (profiles, visits, sensors,
     * tickets). Off by default; enabled on the {@code demo} Spring profile.
     */
    private boolean scenarioEnabled = false;

    /** Moscow calendar days of scenario history (inclusive of today). Clamp 7–30. */
    private int scenarioDays = 14;

    /**
     * When true, wipe and rewrite the scenario on startup. Local/demo only — never expose as a
     * public HTTP reset. Env: {@code GES2_DEMO_FORCE_RESEED}.
     */
    private boolean forceReseed = false;

    public boolean isEnabled() {
      return enabled;
    }

    public void setEnabled(boolean enabled) {
      this.enabled = enabled;
    }

    public boolean isScenarioEnabled() {
      return scenarioEnabled;
    }

    public void setScenarioEnabled(boolean scenarioEnabled) {
      this.scenarioEnabled = scenarioEnabled;
    }

    public int getScenarioDays() {
      return scenarioDays;
    }

    public void setScenarioDays(int scenarioDays) {
      this.scenarioDays = scenarioDays;
    }

    public boolean isForceReseed() {
      return forceReseed;
    }

    public void setForceReseed(boolean forceReseed) {
      this.forceReseed = forceReseed;
    }

    /** Effective day count clamped to the contest range. */
    public int effectiveScenarioDays() {
      return Math.max(7, Math.min(30, scenarioDays <= 0 ? 14 : scenarioDays));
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

  /**
   * Jury demo check-in (virtual presence). Allowed only when the {@code demo} Spring profile is
   * active <em>and</em> this flag is true. Never enable via frontend alone.
   */
  public static class DemoCheckin {
    /** Env: {@code GES2_DEMO_CHECKIN_ENABLED}. Default off. */
    private boolean enabled = false;

    public boolean isEnabled() {
      return enabled;
    }

    public void setEnabled(boolean enabled) {
      this.enabled = enabled;
    }
  }

  /**
   * Demo geofence center/radius until an approved site survey. Used only for one-shot
   * «Я в ГЭС-2» checks — never continuous tracking.
   */
  public static class Geofence {
    /** Demo center near GES-2 (Bolotnaya). Configurable; not a legal boundary claim. */
    private double centerLat = 55.7427;

    private double centerLon = 37.6114;

    /** Meters. Demo default until approved. */
    private double radiusMeters = 180.0;

    public double getCenterLat() {
      return centerLat;
    }

    public void setCenterLat(double centerLat) {
      this.centerLat = centerLat;
    }

    public double getCenterLon() {
      return centerLon;
    }

    public void setCenterLon(double centerLon) {
      this.centerLon = centerLon;
    }

    public double getRadiusMeters() {
      return radiusMeters;
    }

    public void setRadiusMeters(double radiusMeters) {
      this.radiusMeters = radiusMeters;
    }
  }

  /** Automatic CSV import from demo-data inbox. Emulator paths — not live venue feeds. */
  public static class ImportConfig {
    private boolean enabled = true;
    private String inboxDir = "demo-data/inbox";
    private String processedDir = "demo-data/processed";
    private String errorDir = "demo-data/error";
    private String researchConfigPath = "demo-data/research/calibration.json";
    private String defaultSensorSource = "demo-counter";
    private String defaultTicketSource = "demo-tickets";
    /** Fixed delay between inbox scans (ms). */
    private long pollIntervalMs = 30_000L;

    public boolean isEnabled() {
      return enabled;
    }

    public void setEnabled(boolean enabled) {
      this.enabled = enabled;
    }

    public String getInboxDir() {
      return inboxDir;
    }

    public void setInboxDir(String inboxDir) {
      this.inboxDir = inboxDir;
    }

    public String getProcessedDir() {
      return processedDir;
    }

    public void setProcessedDir(String processedDir) {
      this.processedDir = processedDir;
    }

    public String getErrorDir() {
      return errorDir;
    }

    public void setErrorDir(String errorDir) {
      this.errorDir = errorDir;
    }

    public String getResearchConfigPath() {
      return researchConfigPath;
    }

    public void setResearchConfigPath(String researchConfigPath) {
      this.researchConfigPath = researchConfigPath;
    }

    public String getDefaultSensorSource() {
      return defaultSensorSource;
    }

    public void setDefaultSensorSource(String defaultSensorSource) {
      this.defaultSensorSource = defaultSensorSource;
    }

    public String getDefaultTicketSource() {
      return defaultTicketSource;
    }

    public void setDefaultTicketSource(String defaultTicketSource) {
      this.defaultTicketSource = defaultTicketSource;
    }

    public long getPollIntervalMs() {
      return pollIntervalMs;
    }

    public void setPollIntervalMs(long pollIntervalMs) {
      this.pollIntervalMs = pollIntervalMs;
    }
  }

  /**
   * Marketer analytics hub. Goals vocabulary is temporary demo until case-owner data; average visit
   * frequency stays null unless a justified research value is provided.
   */
  public static class Analytics {
    /**
     * Justified average visit frequency for a comparable period. Null → unique physical visitors
     * unavailable («Недостаточно данных»). Do not invent from cookies.
     */
    private Double avgVisitFrequency = null;

    /** Minimum observed visits with both start and end before publishing dwell. */
    private int dwellMinSample = 5;

    /** Label that LEISURE/ART/… mapping is temporary demo vocabulary. */
    private boolean demoGoals = true;

    public Double getAvgVisitFrequency() {
      return avgVisitFrequency;
    }

    public void setAvgVisitFrequency(Double avgVisitFrequency) {
      this.avgVisitFrequency = avgVisitFrequency;
    }

    public int getDwellMinSample() {
      return dwellMinSample;
    }

    public void setDwellMinSample(int dwellMinSample) {
      this.dwellMinSample = dwellMinSample;
    }

    public boolean isDemoGoals() {
      return demoGoals;
    }

    public void setDemoGoals(boolean demoGoals) {
      this.demoGoals = demoGoals;
    }
  }

  /**
   * Optional GigaChat client for marketer insights. Disabled without credentials; TLS verification
   * stays on. Never send emails, visitor ids, or raw events — only computed aggregates.
   */
  public static class GigaChat {
    /** Master switch; also effectively off when authorizationKey is blank. */
    private boolean enabled = false;

    /** Base64 authorization key from Studio (Client ID:Secret). Server-only. */
    private String authorizationKey = "";

    private String scope = "GIGACHAT_API_PERS";

    private String oauthUrl = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth";

    private String apiBaseUrl = "https://api.giga.chat/v1";

    private String model = "GigaChat";

    private int timeoutMs = 12_000;

    public boolean isEnabled() {
      return enabled;
    }

    public void setEnabled(boolean enabled) {
      this.enabled = enabled;
    }

    public String getAuthorizationKey() {
      return authorizationKey;
    }

    public void setAuthorizationKey(String authorizationKey) {
      this.authorizationKey = authorizationKey;
    }

    public String getScope() {
      return scope;
    }

    public void setScope(String scope) {
      this.scope = scope;
    }

    public String getOauthUrl() {
      return oauthUrl;
    }

    public void setOauthUrl(String oauthUrl) {
      this.oauthUrl = oauthUrl;
    }

    public String getApiBaseUrl() {
      return apiBaseUrl;
    }

    public void setApiBaseUrl(String apiBaseUrl) {
      this.apiBaseUrl = apiBaseUrl;
    }

    public String getModel() {
      return model;
    }

    public void setModel(String model) {
      this.model = model;
    }

    public int getTimeoutMs() {
      return timeoutMs;
    }

    public void setTimeoutMs(int timeoutMs) {
      this.timeoutMs = timeoutMs;
    }

    public boolean isConfigured() {
      return enabled && authorizationKey != null && !authorizationKey.isBlank();
    }
  }
}
