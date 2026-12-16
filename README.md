# Skyview Weather Card

Animated Home Assistant dashboard card with a local landscape, dynamic sky and weather effects. Russian interface. Requires no external weather API.

![Skyview Weather Card](https://raw.githubusercontent.com/ipmerlin/skyview-weather-card/main/preview.png)

## Установка через HACS

[Добавить репозиторий в HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=ipmerlin&repository=skyview-weather-card&category=plugin)

1. Откройте ссылку выше или добавьте `https://github.com/ipmerlin/skyview-weather-card` в пользовательские репозитории HACS. Выберите тип «Панель» (Dashboard).
2. Найдите Skyview Weather Card в HACS и скачайте её. Обновите страницу Home Assistant.
3. Откройте редактирование панели и добавьте карточку вручную.

```yaml
type: custom:skyview-weather-card
entity: weather.home
name: Дом
sun_entity: sun.sun
moon_entity: sensor.moon_phase
season_entity: sensor.season
blizzard_speed: 10
animate: true
```

Замените идентификаторы на свои. Нажатие на карточку открывает подробности погодной сущности. Если ресурс не добавился автоматически, зарегистрируйте `/hacsfiles/skyview-weather-card/skyview-weather-card.js` как модуль JavaScript.

Для установки без HACS скачайте JS из [релиза](https://github.com/ipmerlin/skyview-weather-card/releases/latest), скопируйте в `/config/www/` и зарегистрируйте `/local/skyview-weather-card.js` как модуль JavaScript.

## Как работает сцена

- Карточка берёт состояние, температуру, влажность, облачность и ветер из `weather`. Дождь, ливень, снег, мокрый снег, туман, град и гроза меняют анимацию. При снеге и скорости ветра от `blizzard_speed` м/с включается метель. Это визуальная оценка.
- Высота и азимут Солнца задают освещение и движение по небу. Фазу Луны задаёт интеграция Moon. Положение Луны и недостающие астрономические данные вычисляются по времени и координатам HA в браузере с помощью [SunCalc 1.9.0](src/SunCalc-LICENSE). Проекция на пейзаж условная.
- При сплошной облачности светила скрыты. Фаза остаётся внизу, на узком экране виден только значок.
- Фон автоматически меняется по датчику «Время года» (`sensor.season`). Другой датчик можно указать в `season_entity`. Поддерживаются состояния `winter`, `spring`, `summer`, `autumn`. Если датчика нет или он недоступен, используются местное время HA и календарные сезоны с начала декабря, марта, июня и сентября. Для южного полушария сезоны смещены на полгода. Осадки отображаются независимо от фона.
- Анимация приостанавливается вне экрана. Параметр `animate: false` или системное ограничение движения отключает эффекты движения.
- Для просмотра 14 тестовых сцен откройте `demo.html` из скачанного репозитория в браузере. Данные в демо условные.

## Демо прямо в Home Assistant

Нажмите **▷ Демо** в правом верхнем углу карточки. Выберите одну из 18 сцен в списке, листайте стрелками или включите автопоказ с интервалом 8 секунд. Чтобы собрать свою сцену, измените сезон, время суток, погоду и фазу Луны. Ручной выбор останавливает автопоказ.

В демо используются условные показания. Изменения остаются в окне просмотра и не отправляются в HA. Вернуться к текущей погоде можно кнопкой **К погоде HA**, крестиком или клавишей Esc. Для открытия обычных подробностей погоды нажмите на саму карточку вне кнопки «Демо».

![Предпросмотр деморежима](https://raw.githubusercontent.com/ipmerlin/skyview-weather-card/main/demo-preview.png)

## Анимация пейзажа

При ясном ночном небе мерцают звёзды. Первый метеор появляется примерно через 4 секунды, комета через 15 секунд и затем каждые 163 секунды активного просмотра. Это декоративные эффекты, они не предсказывают астрономические события.

Днём в хорошую погоду пролетают птицы. При ветре слабее 7 м/с летом по озеру идёт лодка, а зимой на льду катаются два человека. На открытой воде иногда выпрыгивает рыба, с усилением ветра растут волны. Зимой из трубы домика идёт дым. Задайте `effects: false`, чтобы оставить только основную анимацию погоды.

В [локальной демонстрации](demo.html) кнопки под карточкой позволяют сразу увидеть редкие события. Демо использует тестовые показания и сокращённые интервалы.

## Build

Run `node build.mjs` with Node.js 20+ to regenerate the self-contained module in `dist/`. The landscape was generated with OpenAI ImageGen.
Run the browser checks with `node smoke.cjs` after installing Playwright and its Chromium browser. Set `CHROME_PATH` to use an existing Chrome installation.

