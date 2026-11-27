package ru.ges2.portrait.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ru.ges2.portrait.config.Ges2Properties;
import ru.ges2.portrait.domain.EventCategory;
import ru.ges2.portrait.entity.Artwork;
import ru.ges2.portrait.entity.CulturalEvent;
import ru.ges2.portrait.repository.ArtworkRepository;
import ru.ges2.portrait.repository.CulturalEventRepository;

/**
 * Seeds synthetic demo catalog when empty. Dates are relative to "now" so recommendations stay
 * relevant. These are fictional placeholders — not real GES-2 programme or contacts.
 */
@Component
@Order(100)
public class CatalogSeeder implements ApplicationRunner {

  private static final Logger log = LoggerFactory.getLogger(CatalogSeeder.class);

  private final Ges2Properties properties;
  private final CulturalEventRepository eventRepository;
  private final ArtworkRepository artworkRepository;
  private final Clock clock;

  public CatalogSeeder(
      Ges2Properties properties,
      CulturalEventRepository eventRepository,
      ArtworkRepository artworkRepository,
      Clock clock) {
    this.properties = properties;
    this.eventRepository = eventRepository;
    this.artworkRepository = artworkRepository;
    this.clock = clock;
  }

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    if (!properties.getSeed().isEnabled()) {
      return;
    }
    if (eventRepository.count() == 0) {
      eventRepository.saveAll(demoEvents());
      log.info("Seeded {} synthetic cultural events", eventRepository.count());
    }
    if (artworkRepository.count() == 0) {
      artworkRepository.saveAll(demoArtworks());
      log.info("Seeded {} synthetic artworks", artworkRepository.count());
    }
  }

  private List<CulturalEvent> demoEvents() {
    Instant now = clock.instant();
    return List.of(
        event(
            "demo-exh-light-grid",
            "Сетка света (демо)",
            "Вымышленная выставка о линиях и тенях в зале.",
            EventCategory.EXHIBITION,
            now.plus(2, ChronoUnit.DAYS),
            null,
            List.of("light", "installation"),
            "Зал A"),
        event(
            "demo-exh-paper-tide",
            "Бумажный прилив (демо)",
            "Демонстрационная экспозиция бумажных объектов.",
            EventCategory.EXHIBITION,
            now.plus(5, ChronoUnit.DAYS),
            BigDecimal.valueOf(0),
            List.of("paper", "sculpture"),
            "Зал B"),
        event(
            "demo-perf-echo-room",
            "Комната эха (демо)",
            "Синтетический перформанс со звуковыми петлями.",
            EventCategory.PERFORMANCE,
            now.plus(1, ChronoUnit.DAYS),
            BigDecimal.valueOf(500),
            List.of("sound", "live"),
            "Сцена"),
        event(
            "demo-perf-night-signal",
            "Ночной сигнал (демо)",
            "Вымышленный вечерний перформанс.",
            EventCategory.PERFORMANCE,
            now.plus(8, ChronoUnit.DAYS),
            BigDecimal.valueOf(700),
            List.of("evening", "live"),
            "Сцена"),
        event(
            "demo-game-route-lab",
            "Лаборатория маршрутов (демо)",
            "Игровая прогулка по зонам — только демо-контент.",
            EventCategory.GAME,
            now.plus(3, ChronoUnit.DAYS),
            null,
            List.of("game", "route"),
            "Атриум"),
        event(
            "demo-game-shadow-quest",
            "Квест теней (демо)",
            "Синтетический квест для семейной аудитории.",
            EventCategory.GAME,
            now.plus(10, ChronoUnit.DAYS),
            BigDecimal.valueOf(300),
            List.of("family", "quest"),
            "Двор"),
        event(
            "demo-ws-ink-workshop",
            "Мастерская туши (демо)",
            "Демо-воркшоп по абстрактным пятнам.",
            EventCategory.WORKSHOP,
            now.plus(4, ChronoUnit.DAYS),
            BigDecimal.valueOf(1200),
            List.of("workshop", "ink"),
            "Студия 1",
            "https://example.invalid/register/ink"),
        event(
            "demo-ws-map-fold",
            "Складываем карту (демо)",
            "Воркшоп по бумажным картам — вымышленный.",
            EventCategory.WORKSHOP,
            now.plus(12, ChronoUnit.DAYS),
            BigDecimal.valueOf(900),
            List.of("workshop", "paper"),
            "Студия 2",
            "https://example.invalid/register/map"),
        event(
            "demo-tour-north-wing",
            "Северное крыло с медиатором (демо)",
            "Демо-экскурсия; не связана с реальной программой.",
            EventCategory.MEDIATOR_TOUR,
            now.plus(1, ChronoUnit.DAYS).plus(4, ChronoUnit.HOURS),
            BigDecimal.valueOf(0),
            List.of("tour", "mediator"),
            "Северное крыло"),
        event(
            "demo-tour-archive-path",
            "Путь архива (демо)",
            "Синтетическая медиаторская прогулка.",
            EventCategory.MEDIATOR_TOUR,
            now.plus(6, ChronoUnit.DAYS),
            null,
            List.of("tour", "archive"),
            "Архивный коридор"),
        event(
            "demo-exh-mono-field",
            "Монохромное поле (демо)",
            "Ещё одна вымышленная выставка для каталога.",
            EventCategory.EXHIBITION,
            now.minus(1, ChronoUnit.DAYS),
            null,
            List.of("mono", "field"),
            "Зал C"),
        event(
            "demo-perf-pulse-line",
            "Линия пульса (демо)",
            "Перформанс-заглушка для ближайших рекомендаций.",
            EventCategory.PERFORMANCE,
            now.plus(14, ChronoUnit.DAYS),
            BigDecimal.valueOf(450),
            List.of("pulse", "body"),
            "Сцена"),
        event(
            "demo-ws-listen-circle",
            "Круг слушания (демо)",
            "Воркшоп-заглушка без реальных контактов.",
            EventCategory.WORKSHOP,
            now.plus(7, ChronoUnit.DAYS),
            BigDecimal.valueOf(0),
            List.of("listen", "group"),
            "Студия 3",
            "https://example.invalid/register/listen"));
  }

  private List<Artwork> demoArtworks() {
    return List.of(
        new Artwork(
            "demo-art-axis",
            "Ось (демо)",
            "Синтетический объект в зоне входа.",
            "installation",
            "entrance",
            List.of("axis", "metal")),
        new Artwork(
            "demo-art-veil",
            "Вуаль (демо)",
            "Вымышленная текстильная работа.",
            "textile",
            "hall-a",
            List.of("veil", "soft")),
        new Artwork(
            "demo-art-beacon",
            "Маяк (демо)",
            "Демо-скульптура у лестницы.",
            "sculpture",
            "stairs",
            List.of("beacon", "light")),
        new Artwork(
            "demo-art-ledger",
            "Журнал (демо)",
            "Синтетическая графика в архивной зоне.",
            "graphics",
            "archive",
            List.of("ledger", "ink")));
  }

  private CulturalEvent event(
      String id,
      String title,
      String description,
      EventCategory category,
      Instant startsAt,
      BigDecimal price,
      List<String> tags,
      String location) {
    return event(id, title, description, category, startsAt, price, tags, location, null);
  }

  private CulturalEvent event(
      String id,
      String title,
      String description,
      EventCategory category,
      Instant startsAt,
      BigDecimal price,
      List<String> tags,
      String location,
      String registrationUrl) {
    return new CulturalEvent(
        id, title, description, category, startsAt, price, tags, location, registrationUrl);
  }
}
