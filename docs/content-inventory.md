# Content inventory: eventengineering.com.au

Source: WordPress REST API (`/wp-json/wp/v2/`) and Yoast sitemaps, fetched 2026-12-02T08:38:00+00:00 UTC. Raw JSON is in [`data/wordpress-export/`](../data/wordpress-export/). Regenerate with `python3 scripts/wp_fetch.py && python3 scripts/wp_inventory.py`.

## Counts

| Type | Count | Notes |
|---|---:|---|
| Pages | 28 | Excludes team member pages and skipped items |
| Team Members | 6 | Top-level person pages (no team post type exists) |
| Projects | 99 | Custom post type `project`, URLs under `/project/` |
| News Posts | 11 | Standard WP posts, all in category News |
| Project Categories | 13 | |
| Project Tags | 8 | |
| News Categories | 2 | |
| News Tags | 0 | |
| Media items | 1598 | 1583 images, 15 videos, 439 MB total. API header reports 1599 (see notes) |
| Skipped | 1 | See below |

## Skipped

- [FOOTER](https://www.eventengineering.com.au/footer/) (page, id 25350): Divi footer layout stored as a page, not real content. Still in the raw JSON.
- **Not skipped:** `test-post-copy-copy` and `test-post-copy-2` have test-style slugs but are real, published news articles (EUCALYPT CANOPIES and YIMALIKO MAKORO). They are inventoried and flagged below.

## Anything odd

### Broken links

| Link | Status | Found on |
|---|---|---|
| https://www.eventengineering.com.au/film-production/ | 404 | https://www.eventengineering.com.au/project/marvel-stadium/ |
| https://www.eventengineering.com.au/rigging-theatre-stages/ | 404 | https://www.eventengineering.com.au/project/marvel-stadium/ |
| https://www.eventengineering.com.au/services/commercial-fitouts/ | 404 | https://www.eventengineering.com.au/project/marvel-stadium/ |
| https://www.eventengineering.com.au/structural-event-engineering-services/ | 404 | https://www.eventengineering.com.au/project/halo-broadway-sydney/<br>https://www.eventengineering.com.au/project/marvel-stadium/ |
| https://www.eventengineering.com.au/structural-event-engineering-sydney/ | 404 | https://www.eventengineering.com.au/project/halo-broadway-sydney/<br>https://www.eventengineering.com.au/project/marvel-stadium/ |
| https://www.eventengineering.com.au/temporary-permanent-public-artwork/ | 404 | https://www.eventengineering.com.au/project/marvel-stadium/ |
| https://www.eventengineering.com.au/wp-content/uploads/2014/08/samsung_slide_liner.png | 404 | https://www.eventengineering.com.au/project/samsung-slideliner-bledisloe-cup/ |
| https://www.eventengineering.com.au/wp-content/uploads/2016/10/spider-1.png | 404 | https://www.eventengineering.com.au/project/spider-descent-australian-museum/ |
| https://www.eventengineering.com.au/wp-content/uploads/2025/03/chill-spritz_1080x1080.jpg | 404 | https://www.eventengineering.com.au/test-post-copy-2/<br>https://www.eventengineering.com.au/test-post-copy-copy/<br>https://www.eventengineering.com.au/the-cushion-house/ |

### Internal links that already redirect

These work today but point at old URLs. Update them in the new site.

| Link | Status | Redirects to | Found on |
|---|---|---|---|
| https://www.eventengineering.com.au/CONTACT-US | 301 | https://www.eventengineering.com.au/contact-us-2/ | https://www.eventengineering.com.au/project/halo-broadway-sydney/ |
| https://www.eventengineering.com.au/about | 301 | https://www.eventengineering.com.au/about/ | https://www.eventengineering.com.au/ |
| https://www.eventengineering.com.au/author/brema/ | 301 | https://www.eventengineering.com.au | https://www.eventengineering.com.au/ |
| https://www.eventengineering.com.au/author/holiday/ | 301 | https://www.eventengineering.com.au | https://www.eventengineering.com.au/ |
| https://www.eventengineering.com.au/contact-us | 301 | https://www.eventengineering.com.au/contact-us-2/ | https://www.eventengineering.com.au/about/<br>https://www.eventengineering.com.au/engineering-services/<br>https://www.eventengineering.com.au/events/<br>https://www.eventengineering.com.au/high-risk-works-and-specialist-rigging-design/<br>https://www.eventengineering.com.au/project-management/<br>https://www.eventengineering.com.au/public-art/<br>https://www.eventengineering.com.au/reporting/<br>https://www.eventengineering.com.au/world-records-patents/ |
| https://www.eventengineering.com.au/contact-us/ | 301 | https://www.eventengineering.com.au/contact-us-2/ | https://www.eventengineering.com.au/clients-people-we-work-with/<br>https://www.eventengineering.com.au/engineering-portfolio/<br>https://www.eventengineering.com.au/project/marvel-stadium/ |
| https://www.eventengineering.com.au/events | 301 | https://www.eventengineering.com.au/events/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/engineering-services/ |
| https://www.eventengineering.com.au/film-tv | 301 | https://www.eventengineering.com.au/film-tv/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/engineering-services/ |
| https://www.eventengineering.com.au/high-risk-works-and-specialist-rigging-design | 301 | https://www.eventengineering.com.au/high-risk-works-and-specialist-rigging-design/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/engineering-services/ |
| https://www.eventengineering.com.au/home | 301 | https://www.eventengineering.com.au/ | https://www.eventengineering.com.au/project/halo-broadway-sydney/ |
| https://www.eventengineering.com.au/jeremy-sparks | 301 | https://www.eventengineering.com.au/jeremy-sparks/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/about/ |
| https://www.eventengineering.com.au/morgan-sheehy | 301 | https://www.eventengineering.com.au/morgan-sheehy/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/about/ |
| https://www.eventengineering.com.au/news | 301 | https://www.eventengineering.com.au/news/ | https://www.eventengineering.com.au/ |
| https://www.eventengineering.com.au/privacy-policy | 301 | https://www.eventengineering.com.au/privacy-policy/ | https://www.eventengineering.com.au/project/halo-broadway-sydney/ |
| https://www.eventengineering.com.au/project-management | 301 | https://www.eventengineering.com.au/project-management/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/engineering-services/ |
| https://www.eventengineering.com.au/public-art | 301 | https://www.eventengineering.com.au/public-art/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/engineering-services/ |
| https://www.eventengineering.com.au/reinaldo-tucki | 301 | https://www.eventengineering.com.au/reinaldo-tucki/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/about/ |
| https://www.eventengineering.com.au/reporting | 301 | https://www.eventengineering.com.au/reporting/ | https://www.eventengineering.com.au/<br>https://www.eventengineering.com.au/engineering-services/ |

### Images used in content that are not in the media library

3 image paths are referenced in content but match no media item, usually because the file was uploaded outside WordPress or its media item was deleted. Status is from a live check.

| Image path | Status | Used on |
|---|---|---|
| `/wp-content/uploads/2014/08/samsung_slide_liner.png` | 404 | https://www.eventengineering.com.au/project/samsung-slideliner-bledisloe-cup/ |
| `/wp-content/uploads/2016/10/spider-1.png` | 404 | https://www.eventengineering.com.au/project/spider-descent-australian-museum/ |
| `/wp-content/uploads/2025/03/chill-spritz_1080x1080.jpg` | 404 | https://www.eventengineering.com.au/test-post-copy-2/<br>https://www.eventengineering.com.au/test-post-copy-copy/<br>https://www.eventengineering.com.au/the-cushion-house/ |

### Content returned as raw Divi shortcodes

- For these items the API returns raw Divi shortcodes rather than HTML, so an importer must parse the shortcodes. Their images are still counted (from shortcode `src`/`gallery_ids`). Check the live pages separately before assuming they render badly:
- [Portfolio](https://www.eventengineering.com.au/engineering-portfolio/) (page)
- [Public Art](https://www.eventengineering.com.au/public-art/) (page)
- [Film & TV](https://www.eventengineering.com.au/film-tv/) (page)
- [High Risk Works & Specialist Rigging Design](https://www.eventengineering.com.au/high-risk-works-and-specialist-rigging-design/) (page)
- [Pop-up & Temporary Structures](https://www.eventengineering.com.au/popup-temporary-structures/) (page)
- [Nomanslanding](https://www.eventengineering.com.au/project/nomanslanding/) (project)
- [SEEDS OF FLIGHT](https://www.eventengineering.com.au/seeds-of-flight/) (news post)
- [THE CUSHION HOUSE](https://www.eventengineering.com.au/the-cushion-house/) (news post)
- [EUCALYPT CANOPIES](https://www.eventengineering.com.au/test-post-copy-copy/) (news post)
- [THE LAND AROUND US](https://www.eventengineering.com.au/the-land-around-us/) (news post)
- [YIMALIKO MAKORO](https://www.eventengineering.com.au/test-post-copy-2/) (news post)
- [CLIFF](https://www.eventengineering.com.au/cliff-project-highlight/) (news post)
- [GIRLS NIGHT OUT](https://www.eventengineering.com.au/girls-night-out/) (news post)
- [SYDNEYS SUPER TUNNELS](https://www.eventengineering.com.au/sydneys-super-tunnels/) (news post)
- [VIVID 2025](https://www.eventengineering.com.au/vivid-2025/) (news post)
- [DARK MOFO 2025](https://www.eventengineering.com.au/dark-mofo-2025/) (news post)
- [SQUID GAMES](https://www.eventengineering.com.au/squid-games/) (news post)

### -2 style slugs

- [Contact](https://www.eventengineering.com.au/contact-us-2/) (page): no `contact-us` exists, so WordPress probably added `-2` because the slug was taken when this was created (by a since-deleted or trashed item)
- [Home](https://www.eventengineering.com.au/) (page): no `home` exists, so WordPress probably added `-2` because the slug was taken when this was created (by a since-deleted or trashed item)
- [News](https://www.eventengineering.com.au/news-2/) (page): no `news` exists, so WordPress probably added `-2` because the slug was taken when this was created (by a since-deleted or trashed item)
- [Public Art Maintenance](https://www.eventengineering.com.au/public-art-maintenance-2/) (page): no `public-art-maintenance` exists, so WordPress probably added `-2` because the slug was taken when this was created (by a since-deleted or trashed item)
- [Dilapidation Reports](https://www.eventengineering.com.au/dilapidation-reports-2/) (page): no `dilapidation-reports` exists, so WordPress probably added `-2` because the slug was taken when this was created (by a since-deleted or trashed item)
- [Major production released 2017](https://www.eventengineering.com.au/project/major-production-released-2017-2/) (project): `major-production-released-2017` also exists, see [Major production released 2017](https://www.eventengineering.com.au/project/major-production-released-2017/) (project)
- [YIMALIKO MAKORO](https://www.eventengineering.com.au/test-post-copy-2/) (news post): no `test-post-copy` exists, so WordPress probably added `-2` because the slug was taken when this was created (by a since-deleted or trashed item)

### Numeric slugs

- [Laughing Stars](https://www.eventengineering.com.au/project/207196/) (project): saved without a title, so WordPress used the post ID as the slug
- [Bamboo Exquisite Tower](https://www.eventengineering.com.au/project/207304/) (project): saved without a title, so WordPress used the post ID as the slug

### Real content with test/copy slugs

- [EUCALYPT CANOPIES](https://www.eventengineering.com.au/test-post-copy-copy/) (news post): slug `test-post-copy-copy` looks like test content but this is a real, published article. Kept; give it a proper slug and redirect.
- [YIMALIKO MAKORO](https://www.eventengineering.com.au/test-post-copy-2/) (news post): slug `test-post-copy-2` looks like test content but this is a real, published article. Kept; give it a proper slug and redirect.

### Duplicate titles

- **Vivid Sydney 2017**: [vivid-sydney-2017](https://www.eventengineering.com.au/vivid-sydney-2017/) (page), [vivid-sydney-2017](https://www.eventengineering.com.au/project/vivid-sydney-2017/) (project)
- **Vivid Sydney 2018**: [vivid-sydney-2018](https://www.eventengineering.com.au/vivid-sydney-2018/) (page), [vivid-sydney-2018](https://www.eventengineering.com.au/project/vivid-sydney-2018/) (project)
- **Major production released 2017**: [major-production-released-2017-2](https://www.eventengineering.com.au/project/major-production-released-2017-2/) (project), [major-production-released-2017](https://www.eventengineering.com.au/project/major-production-released-2017/) (project)
- **CLIFF**: [cliff](https://www.eventengineering.com.au/project/cliff/) (project), [cliff-project-highlight](https://www.eventengineering.com.au/cliff-project-highlight/) (news post)
- **VIVID 2025**: [vivid-2025](https://www.eventengineering.com.au/project/vivid-2025/) (project), [vivid-2025](https://www.eventengineering.com.au/vivid-2025/) (news post)

### Empty taxonomy terms (0 items, archive page still live)

- project category [Housing](https://www.eventengineering.com.au/project_category/housing/)
- project tag [Magic Circle](https://www.eventengineering.com.au/project_tag/magic-circle/)
- news category [Uncategorized](https://www.eventengineering.com.au/uncategorized/)

### Two URLs for the same section

- news category archive [https://www.eventengineering.com.au/news/](https://www.eventengineering.com.au/news/) and page [https://www.eventengineering.com.au/news-2/](https://www.eventengineering.com.au/news-2/) are both live. The page probably got `-2` because the archive already used `/news/`.

### Same slug used as both project category and project tag

- `permanent-public-art`

### Missing from sitemaps

- All 11 news posts: Yoast has no `post-sitemap.xml` (post sitemap disabled).
- https://www.eventengineering.com.au/project_category/housing/ (project category)
- https://www.eventengineering.com.au/project_tag/magic-circle/ (project tag)
- https://www.eventengineering.com.au/uncategorized/ (news category)

### In sitemap but not in the API

- https://www.eventengineering.com.au/project/

### Shared image block on project pages

- 89 images appear on 20 or more items. They come from the "More work from Event Engineering" grid (Divi global module 206109) at the bottom of project pages, which shows other projects' thumbnails. They are left out of the per-item image counts below, but still count as used in the media CSV.

### Media

- **API count mismatch:** `X-WP-Total` says 1599 but pagination returned 1598. WordPress counts attachments whose parent post is private or draft but does not return them unauthenticated. The missing item needs a logged-in export to recover.
- **Missing alt text:** 908 of 1583 images (57%).
- **Not used by any inventoried item:** 440 of 1598 media items (not referenced in content or as a featured image). Likely candidates to leave behind in the migration. Images used only in theme templates or widgets may also be counted here.
- **Videos:** 15 (video/mp4, video/quicktime, video/webm); `.mov` files will not play in most browsers.
- **Largest files:** [F1-1.mp4](https://www.eventengineering.com.au/wp-content/uploads/2015/09/F1-1.mp4) (50.6 MB), [IMG_0420.mov](https://www.eventengineering.com.au/wp-content/uploads/2014/05/IMG_0420.mov) (37.5 MB), [pirates.mov](https://www.eventengineering.com.au/wp-content/uploads/2017/06/pirates.mov) (22.9 MB), [Melissa-Carey-Art-Installation-video-by-Randall-Evans-Version2-1.mov](https://www.eventengineering.com.au/wp-content/uploads/2018/02/Melissa-Carey-Art-Installation-video-by-Randall-Evans-Version2-1.mov) (21.2 MB), [pirtes2.mov](https://www.eventengineering.com.au/wp-content/uploads/2017/06/pirtes2.mov) (15.5 MB), [IMG_2086.mov](https://www.eventengineering.com.au/wp-content/uploads/2016/10/IMG_2086.mov) (8.7 MB), [19822114_1389522381124905_963496357178376192_n.mp4](https://www.eventengineering.com.au/wp-content/uploads/2017/07/19822114_1389522381124905_963496357178376192_n.mp4) (7.5 MB), [bondi.mov](https://www.eventengineering.com.au/wp-content/uploads/2017/12/bondi.mov) (7.3 MB), [World-Most-Powerful-Trebuchet-Catapult.mp4](https://www.eventengineering.com.au/wp-content/uploads/2015/09/World-Most-Powerful-Trebuchet-Catapult.mp4) (6.9 MB), [F1.webm](https://www.eventengineering.com.au/wp-content/uploads/2015/09/F1.webm) (6.8 MB)
- Full list with URL, alt text, dimensions, file size and where each item is used: [`media-inventory.csv`](../data/wordpress-export/media-inventory.csv).

### External links

176 unique external links found in content. Listed only, not checked.

<details><summary>Show external links</summary>

- http://au.reachout.com/
- http://australianmuseum.net.au/landing/spiders-alive-and-deadly/
- http://b.env.sc/
- http://danielboud.com/
- http://jackthompsonfoundation.com/
- http://shellys.com.au/precinct/
- http://starcengineering.com.au/
- http://www.caveurban.com/near-kin-kin-art-and-about-sydney-2015-2/
- http://www.caveurban.com/sbts-bondi-2014-1-1/
- http://www.caveurban.com/wang-wen-chih1/
- http://www.gettyimages.com/detail/618672678
- https://apparatus.net.au/artworks/cliff/
- https://carolinerothwell.wordpress.com/
- https://createdigital.org.au/how-engineers-bring-vivid-sydney-to-life/
- https://en.wikipedia.org/wiki/Sail
- https://maps.app.goo.gl/oszdZaTfnohEDUfcA
- https://www.1elizabeth.com.au/the-precinct/public-art/mikala-dwyer.html
- https://www.dropbox.com/scl/fo/hix444gg5ajn5kj1g27x8/ABwmwdM7RUuW8WKBGntVbJw?rlkey=d1fykiq2qd7bmbpvepuhd94q8&st=t2a9dq6r&dl=0
- https://www.facebook.com/share/v/1BgRmj7QKa/?mibextid=wwXIfr
- https://www.google.com/maps/place/241%2F243+Abercrombie+St,+Darlington+NSW+2008/@-33.8908337,151.1938669,902m/data=!3m2!1e3!4b1!4m5!3m4!1s0x6b12b1d7320e7513:0xd6fefa85412d74f0!8m2!3d-33.8908337!4d151.1964418?entry=ttu&g_ep=EgoyMDI2MDcyOS4wIKXMDSoASAFQAw%3D%3D
- https://www.sbs.com.au/ondemand/tv-series/sydneys-super-tunnel/season-2/sydneys-super-tunnel-s2-ep4/2419056707694
- https://www.sbs.com.au/ondemand/watch/2342146627877
- https://www.sbs.com.au/ondemand/watch/2419056707694
- https://www.smh.com.au/national/nsw/first-reconciliation-plan-tied-to-country-vows-more-indigenous-jobs-20201108-p56cjh.html
- https://www.vividsydney.com/event/light/100-ways-say-i-love-you
- https://www.vividsydney.com/event/light/1000-cranes
- https://www.vividsydney.com/event/light/555-nanometers
- https://www.vividsydney.com/event/light/88-bars
- https://www.vividsydney.com/event/light/a-mirrored-city
- https://www.vividsydney.com/event/light/activated
- https://www.vividsydney.com/event/light/alien-visitor-tumbalong-lights-inclusive-playspace
- https://www.vividsydney.com/event/light/always-coming-always-going
- https://www.vividsydney.com/event/light/aperture
- https://www.vividsydney.com/event/light/aqueous
- https://www.vividsydney.com/event/light/astral
- https://www.vividsydney.com/event/light/atmos
- https://www.vividsydney.com/event/light/ballerina
- https://www.vividsydney.com/event/light/beat-loon
- https://www.vividsydney.com/event/light/beetopia
- https://www.vividsydney.com/event/light/beneath-sea-tumbalong-lights
- https://www.vividsydney.com/event/light/bin-chickens
- https://www.vividsydney.com/event/light/birds-lumos
- https://www.vividsydney.com/event/light/bloom
- https://www.vividsydney.com/event/light/bloom-2022
- https://www.vividsydney.com/event/light/bower
- https://www.vividsydney.com/event/light/bubble-magician
- https://www.vividsydney.com/event/light/bump-in-the-night
- https://www.vividsydney.com/event/light/cascading-harp
- https://www.vividsydney.com/event/light/celestial
- https://www.vividsydney.com/event/light/celestial-pancake
- https://www.vividsydney.com/event/light/checkmate
- https://www.vividsydney.com/event/light/chronoharp
- https://www.vividsydney.com/event/light/chrysalis
- https://www.vividsydney.com/event/light/circa
- https://www.vividsydney.com/event/light/city-gazing-sydney
- https://www.vividsydney.com/event/light/closer
- https://www.vividsydney.com/event/light/consumable
- https://www.vividsydney.com/event/light/convergence
- https://www.vividsydney.com/event/light/corpi-celesti
- https://www.vividsydney.com/event/light/cradle
- https://www.vividsydney.com/event/light/crank-zappa-jellyfish
- https://www.vividsydney.com/event/light/crosswalk-this-way
- https://www.vividsydney.com/event/light/dancing-grass
- https://www.vividsydney.com/event/light/dandelion
- https://www.vividsydney.com/event/light/dipping-birds
- https://www.vividsydney.com/event/light/earth
- https://www.vividsydney.com/event/light/earth-deities
- https://www.vividsydney.com/event/light/electric-forest
- https://www.vividsydney.com/event/light/electroluminescent-cross-stitch
- https://www.vividsydney.com/event/light/empyrean
- https://www.vividsydney.com/event/light/enchanted-garden-tumbalong-lights
- https://www.vividsydney.com/event/light/endless-love
- https://www.vividsydney.com/event/light/ephemeral-oceanic
- https://www.vividsydney.com/event/light/fall
- https://www.vividsydney.com/event/light/firefly-field
- https://www.vividsydney.com/event/light/flipflop
- https://www.vividsydney.com/event/light/florescentia
- https://www.vividsydney.com/event/light/focus
- https://www.vividsydney.com/event/light/fractal
- https://www.vividsydney.com/event/light/fragmented
- https://www.vividsydney.com/event/light/fugu
- https://www.vividsydney.com/event/light/future-natives
- https://www.vividsydney.com/event/light/garden-sweeties
- https://www.vividsydney.com/event/light/ghosts
- https://www.vividsydney.com/event/light/gravitational-grid
- https://www.vividsydney.com/event/light/gullivers-swift-travel-service
- https://www.vividsydney.com/event/light/habitat
- https://www.vividsydney.com/event/light/halo
- https://www.vividsydney.com/event/light/harbour-watchman
- https://www.vividsydney.com/event/light/harmony
- https://www.vividsydney.com/event/light/harmony-valley-rainbow-peace-trees-friendship
- https://www.vividsydney.com/event/light/harp-city
- https://www.vividsydney.com/event/light/hee-nalu
- https://www.vividsydney.com/event/light/helix
- https://www.vividsydney.com/event/light/how-many-light-bulbs
- https://www.vividsydney.com/event/light/i-hear-you-do-you-hear-me
- https://www.vividsydney.com/event/light/illuminosaurus
- https://www.vividsydney.com/event/light/impressions
- https://www.vividsydney.com/event/light/infinity-room
- https://www.vividsydney.com/event/light/jungle-boogie
- https://www.vividsydney.com/event/light/ka3323
- https://www.vividsydney.com/event/light/kinetic-perspective
- https://www.vividsydney.com/event/light/let-it-snow
- https://www.vividsydney.com/event/light/light-houses
- https://www.vividsydney.com/event/light/light-sentinels
- https://www.vividsydney.com/event/light/light-thoughts
- https://www.vividsydney.com/event/light/liminal-hour
- https://www.vividsydney.com/event/light/little-birdie-told-me
- https://www.vividsydney.com/event/light/luminous-flight
- https://www.vividsydney.com/event/light/lux-populi
- https://www.vividsydney.com/event/light/macula
- https://www.vividsydney.com/event/light/made
- https://www.vividsydney.com/event/light/mailbox
- https://www.vividsydney.com/event/light/manta-rain
- https://www.vividsydney.com/event/light/migration
- https://www.vividsydney.com/event/light/murmuration
- https://www.vividsydney.com/event/light/nacre
- https://www.vividsydney.com/event/light/nautilus-forest
- https://www.vividsydney.com/event/light/neon-graffiti-still-here
- https://www.vividsydney.com/event/light/never-ends
- https://www.vividsydney.com/event/light/night-walkers
- https://www.vividsydney.com/event/light/night-whisper
- https://www.vividsydney.com/event/light/nostalgia-above
- https://www.vividsydney.com/event/light/nura
- https://www.vividsydney.com/event/light/oasis
- https://www.vividsydney.com/event/light/ocean-sentinels
- https://www.vividsydney.com/event/light/octopoda
- https://www.vividsydney.com/event/light/octopoda-0
- https://www.vividsydney.com/event/light/parrot-party
- https://www.vividsydney.com/event/light/peacock
- https://www.vividsydney.com/event/light/rayuela
- https://www.vividsydney.com/event/light/regal-peacock
- https://www.vividsydney.com/event/light/rejuvenate
- https://www.vividsydney.com/event/light/resonance
- https://www.vividsydney.com/event/light/revive-reef
- https://www.vividsydney.com/event/light/river-light
- https://www.vividsydney.com/event/light/robot-spaceland
- https://www.vividsydney.com/event/light/samsung-electric-playground
- https://www.vividsydney.com/event/light/scale-sea-tumbalong-lights
- https://www.vividsydney.com/event/light/shard
- https://www.vividsydney.com/event/light/sirius
- https://www.vividsydney.com/event/light/space-arena
- https://www.vividsydney.com/event/light/spaceballs-tumbalong-lights-inclusive-playspace
- https://www.vividsydney.com/event/light/specularity
- https://www.vividsydney.com/event/light/spirograph
- https://www.vividsydney.com/event/light/spreading-life
- https://www.vividsydney.com/event/light/strybx-2032
- https://www.vividsydney.com/event/light/sunflowers
- https://www.vividsydney.com/event/light/sydneyland
- https://www.vividsydney.com/event/light/symphony
- https://www.vividsydney.com/event/light/synaptic-array
- https://www.vividsydney.com/event/light/synergy
- https://www.vividsydney.com/event/light/temple
- https://www.vividsydney.com/event/light/tetra
- https://www.vividsydney.com/event/light/the-last-ocean
- https://www.vividsydney.com/event/light/the-windspinners
- https://www.vividsydney.com/event/light/timber-aurora
- https://www.vividsydney.com/event/light/timekeeper
- https://www.vividsydney.com/event/light/tomorrows-blossoming
- https://www.vividsydney.com/event/light/torrent
- https://www.vividsydney.com/event/light/torus
- https://www.vividsydney.com/event/light/triangulum
- https://www.vividsydney.com/event/light/trumpet-flowers
- https://www.vividsydney.com/event/light/twenty-seven
- https://www.vividsydney.com/event/light/under-milky-way-tumbalong-lights-inclusive-playspace
- https://www.vividsydney.com/event/light/unnoticed
- https://www.vividsydney.com/event/light/unsui
- https://www.vividsydney.com/event/light/visible-dynamics
- https://www.vividsydney.com/event/light/waratah-2016
- https://www.vividsydney.com/event/light/watch-your-chips
- https://www.vividsydney.com/event/light/we-are-one
- https://www.vividsydney.com/event/light/what-city-people
- https://www.vividsydney.com/event/light/winter-camp
- https://www.vividsydney.com/event/light/wobbelees
- https://www.vividsydney.com/event/light/you-lookin-me
- https://youtu.be/V3C-n3YHgVI?si=1q7Qjgpxl7JduGwI

</details>

## Every item

Image count = unique images in the item's content plus its featured image, with resized copies (e.g. `-1024x768`) counted once.

### Pages (28)

| Title | Current URL | Type | Images |
|---|---|---|---:|
| About | https://www.eventengineering.com.au/about/ | page | 17 |
| Awards & Qualifications | https://www.eventengineering.com.au/awards-qualifications/ | page | 1 |
| Careers | https://www.eventengineering.com.au/careers/ | page | 1 |
| Charity Work | https://www.eventengineering.com.au/engineering-services/charity-work/ | page | 9 |
| Contact | https://www.eventengineering.com.au/contact-us-2/ | page | 2 |
| Dilapidation Reports | https://www.eventengineering.com.au/dilapidation-reports-2/ | page | 4 |
| Engineering Services | https://www.eventengineering.com.au/engineering-services/ | page | 7 |
| Events | https://www.eventengineering.com.au/events/ | page | 4 |
| Film & TV | https://www.eventengineering.com.au/film-tv/ | page | 7 |
| High Risk Works & Specialist Rigging Design | https://www.eventengineering.com.au/high-risk-works-and-specialist-rigging-design/ | page | 5 |
| Home | https://www.eventengineering.com.au/ | page | 20 |
| News | https://www.eventengineering.com.au/news-2/ | page | 12 |
| Partners & Clients | https://www.eventengineering.com.au/clients-people-we-work-with/ | page | 64 |
| Pop-up & Temporary Structures | https://www.eventengineering.com.au/popup-temporary-structures/ | page | 16 |
| Portfolio | https://www.eventengineering.com.au/engineering-portfolio/ | page | 2 |
| Privacy policy | https://www.eventengineering.com.au/privacy-policy/ | page | 0 |
| Project Management | https://www.eventengineering.com.au/project-management/ | page | 9 |
| Public Art | https://www.eventengineering.com.au/public-art/ | page | 11 |
| Public Art Maintenance | https://www.eventengineering.com.au/public-art-maintenance-2/ | page | 3 |
| Reporting | https://www.eventengineering.com.au/reporting/ | page | 5 |
| Residential Alterations & Additions | https://www.eventengineering.com.au/residential-alterations-additions/ | page | 7 |
| Thank YOU | https://www.eventengineering.com.au/thank-you/ | page | 0 |
| Vivid 2019 | https://www.eventengineering.com.au/vivid-sydney-2019/ | page | 46 |
| Vivid Sydney 2017 | https://www.eventengineering.com.au/vivid-sydney-2017/ | page | 30 |
| Vivid Sydney 2018 | https://www.eventengineering.com.au/vivid-sydney-2018/ | page | 46 |
| Vivid Sydney 2022 | https://www.eventengineering.com.au/vivid-sydney-2022/ | page | 33 |
| VIVID Sydney 2023 | https://www.eventengineering.com.au/vivid-sydney-2023/ | page | 15 |
| World Records & Patents | https://www.eventengineering.com.au/world-records-patents/ | page | 2 |

### Team Members (6)

| Title | Current URL | Type | Images |
|---|---|---|---:|
| Damian Ferrari | https://www.eventengineering.com.au/damian-ferrari/ | team member | 1 |
| Jeremy Sparks | https://www.eventengineering.com.au/jeremy-sparks/ | team member | 1 |
| Michael Sheehy | https://www.eventengineering.com.au/michael-sheehy/ | team member | 1 |
| Morgan Sheehy | https://www.eventengineering.com.au/morgan-sheehy/ | team member | 1 |
| Reinaldo Tucki | https://www.eventengineering.com.au/reinaldo-tucki/ | team member | 1 |
| Tatiana Bolshakova | https://www.eventengineering.com.au/tatiana-bolshakova/ | team member | 1 |

### Projects (99)

| Title | Current URL | Type | Images |
|---|---|---|---:|
| Adele Concert Main Stage, Video & PA Towers | https://www.eventengineering.com.au/project/adele-concert-main-stage-video-pa-towers/ | project | 12 |
| ALWAYS at Barangaroo Reserve | https://www.eventengineering.com.au/project/always-at-barangaroo-reserve/ | project | 6 |
| Apollo 11 at Barangaroo | https://www.eventengineering.com.au/project/apollo-11-at-barangaroo/ | project | 9 |
| Art & About Sydney: H2O Water Bar | https://www.eventengineering.com.au/project/art-and-about-sydney-h20-water-bar/ | project | 2 |
| Australia’s Next Top Model | https://www.eventengineering.com.au/project/australias-next-top-model/ | project | 6 |
| Avo-Condo | https://www.eventengineering.com.au/project/avo-condo/ | project | 5 |
| Bamboo Exquisite Tower | https://www.eventengineering.com.au/project/207304/ | project | 7 |
| Big Red Bash – KFC Food Truck Activation | https://www.eventengineering.com.au/project/big-red-bash-kfc-food-truck-activation/ | project | 11 |
| BOWL-A-RAMA Bondi Beach 2016 | https://www.eventengineering.com.au/project/bowl-a-rama-bondi-beach-2016/ | project | 8 |
| Canopy | https://www.eventengineering.com.au/project/canopy-2020/ | project | 4 |
| Cartwheeling Youngsters at Rhodes Foreshore | https://www.eventengineering.com.au/project/cartwheeling-youngsters-at-rhodes-foreshore/ | project | 7 |
| Cathedral of Light | https://www.eventengineering.com.au/project/cathedral-of-light/ | project | 5 |
| Cave Urban – Save Our Souls \| Bondi | https://www.eventengineering.com.au/project/cave-urban-save-our-souls-bondi/ | project | 0 |
| Ceramic Mural Wall | https://www.eventengineering.com.au/project/ceramic-mural-wall/ | project | 3 |
| Chinese New Year Zodiacs 2016 | https://www.eventengineering.com.au/project/chinese-new-year-zodiacs/ | project | 9 |
| Chinese New Year – Sydney 2017 | https://www.eventengineering.com.au/project/chinese-new-year-sydney-2017/ | project | 10 |
| City Lights | https://www.eventengineering.com.au/project/city-lights/ | project | 10 |
| CLIFF | https://www.eventengineering.com.au/project/cliff/ | project | 9 |
| Cloud Nation | https://www.eventengineering.com.au/project/cloud-nation-green-square-sydney/ | project | 6 |
| Cocoon – White Night Melbourne 2019 | https://www.eventengineering.com.au/project/cocoon-white-night-melbourne-2019/ | project | 7 |
| Coldplay Stage – Allianz Stadium | https://www.eventengineering.com.au/project/coldplay-stage-allianz-stadium/ | project | 3 |
| Colour Fields: MCA Pop-Up Bar | https://www.eventengineering.com.au/project/colour-fields-mca-pop-bar/ | project | 11 |
| Continuum | https://www.eventengineering.com.au/project/continuum/ | project | 4 |
| Creative Stage – Sydney Opera House | https://www.eventengineering.com.au/project/creative-stage-sydney-opera-house/ | project | 5 |
| Daniel Boyd – Macquarie Bank commission | https://www.eventengineering.com.au/project/daniel-boyd-macquarie-bank-commission/ | project | 3 |
| Dark Mofo Ogoh Ogoh Willow Tree | https://www.eventengineering.com.au/project/dark-mofo-ogoh-ogoh-willow-tree/ | project | 19 |
| Food Fight | https://www.eventengineering.com.au/project/food-fight/ | project | 4 |
| Fortune Circle | https://www.eventengineering.com.au/project/fortune-circle/ | project | 5 |
| Game of Thrones Premier | https://www.eventengineering.com.au/project/game-thrones-premier/ | project | 6 |
| George Street Christmas Wreaths | https://www.eventengineering.com.au/project/george-street-christmas-wreaths/ | project | 7 |
| Halo Maintenance | https://www.eventengineering.com.au/project/halo-maintenance/ | project | 3 |
| Halo, Broadway – Sydney | https://www.eventengineering.com.au/project/halo-broadway-sydney/ | project | 5 |
| Handball World Cup – Doha \| 2015 | https://www.eventengineering.com.au/project/handball-world-cup-doha/ | project | 10 |
| High Water | https://www.eventengineering.com.au/project/high-water/ | project | 19 |
| HSBC Wynyard Fitout | https://www.eventengineering.com.au/project/hsbc-wynyard-fitout/ | project | 13 |
| Illawarra Placed Landscape | https://www.eventengineering.com.au/project/illawarra-placed-landscape/ | project | 5 |
| I’m a Celebrity – Australia | https://www.eventengineering.com.au/project/im-a-celebrity-australia/ | project | 13 |
| James Angus – Omnia | https://www.eventengineering.com.au/project/james-angus-omnia/ | project | 6 |
| Julia Bridge – Cave Urban | https://www.eventengineering.com.au/project/julia-bridge-cave-urban/ | project | 5 |
| Katy Perry ‘Swish Swish’ The Voice Australia | https://www.eventengineering.com.au/project/katy-perry-swish-swish-voice-australia/ | project | 8 |
| Laughing Stars | https://www.eventengineering.com.au/project/207196/ | project | 2 |
| Lu Xinjian | https://www.eventengineering.com.au/project/lu-xinjian/ | project | 0 |
| Mad Max: Fury Road | https://www.eventengineering.com.au/project/mad-max-fury-road/ | project | 11 |
| Madama Butterfly Floating Stage – Sydney | https://www.eventengineering.com.au/project/madama-butterfly-floating-stage-sydney/ | project | 12 |
| Major production released 2017 | https://www.eventengineering.com.au/project/major-production-released-2017-2/ | project | 13 |
| Major production released 2017 | https://www.eventengineering.com.au/project/major-production-released-2017/ | project | 12 |
| Marvel Stadium | https://www.eventengineering.com.au/project/marvel-stadium/ | project | 5 |
| Mercedes – Benz: The Temporium | https://www.eventengineering.com.au/project/mercedes-benz-the-temporium/ | project | 7 |
| Ministry of Sound Australia – Sydney Residence | https://www.eventengineering.com.au/project/ministry-sound-australia-sydney-residence/ | project | 7 |
| Near Kin-Kin – Cave Urban | https://www.eventengineering.com.au/project/cave-urban-near-kin-kin/ | project | 6 |
| Nick Cave: Until | https://www.eventengineering.com.au/project/nick-cave-until/ | project | 14 |
| Nike Battleforce 2018 Docklands Studio | https://www.eventengineering.com.au/project/nike-battleforce-2018-docklands-studio/ | project | 10 |
| Nomanslanding | https://www.eventengineering.com.au/project/nomanslanding/ | project | 24 |
| Non La Lights | https://www.eventengineering.com.au/project/non-la-lights/ | project | 2 |
| Obelisk Condom | https://www.eventengineering.com.au/project/obelisk-condom/ | project | 10 |
| Parabolic Lovecloud | https://www.eventengineering.com.au/project/heart-of-bondi/ | project | 7 |
| Radio Nova Trebuchet | https://www.eventengineering.com.au/project/radio-nova-catapult/ | project | 3 |
| Reach Out Mardi Gras Parade Float | https://www.eventengineering.com.au/project/reach-mardi-gras-parade-float/ | project | 5 |
| Renault Sport Formula One Team | https://www.eventengineering.com.au/project/renault-sport/ | project | 6 |
| Rhur Triennale – Germany | https://www.eventengineering.com.au/project/rhur-trienalle-germany/ | project | 1 |
| Road to Nowhere | https://www.eventengineering.com.au/project/road-to-nowhere/ | project | 4 |
| S(w)ing – Turpin + Crawford | https://www.eventengineering.com.au/project/swing-turpin-crawford/ | project | 6 |
| Samsung at Telstra Vantage | https://www.eventengineering.com.au/project/samsung-at-telstra-vantage/ | project | 6 |
| Samsung Slideliner – Bledisloe Cup | https://www.eventengineering.com.au/project/samsung-slideliner-bledisloe-cup/ | project | 8 |
| Samsung Slideliner – Real Madrid | https://www.eventengineering.com.au/project/samsung-slideliner-real-madrid/ | project | 1 |
| Sculpture by the Sea – Golden Hour | https://www.eventengineering.com.au/project/sculpture-sea-golden-hour/ | project | 12 |
| Sharyn Egan’s Flannel Flowers | https://www.eventengineering.com.au/project/sharyn-egans-flannel-flowers/ | project | 7 |
| Shellharbour Worker’s Club Fitout | https://www.eventengineering.com.au/project/shellharbour-workers-club-fitout/ | project | 20 |
| Shelter of Hollows | https://www.eventengineering.com.au/project/shelter-of-hollows/ | project | 3 |
| Soaring Dragon | https://www.eventengineering.com.au/project/soaring-dragon/ | project | 2 |
| Spectrum Now Festival 2016 | https://www.eventengineering.com.au/project/spectrum-now-festival-2016/ | project | 5 |
| Spider Descent – Australian Museum | https://www.eventengineering.com.au/project/spider-descent-australian-museum/ | project | 8 |
| Spiders – Alive & Deadly Exhibition | https://www.eventengineering.com.au/project/spiders-alive-deadly-installation/ | project | 5 |
| Squid Game Doll | https://www.eventengineering.com.au/project/squid-game-doll/ | project | 3 |
| TAFE Ultimo Suspended Scaffold Working Platform, Safety Net & Catch Net System | https://www.eventengineering.com.au/project/tafe-ultimo-rigging-scaffold/ | project | 10 |
| Taylor Swift Australian Tour | https://www.eventengineering.com.au/project/taylor-swift-australian-tour/ | project | 7 |
| The Big Adventure channel 7 | https://www.eventengineering.com.au/project/the-big-adventure-channel-7/ | project | 4 |
| The Centenary Exhibition – Anzac Memorial | https://www.eventengineering.com.au/project/the-centenary-exhibition-anzac-memorial/ | project | 11 |
| The Composer | https://www.eventengineering.com.au/project/the-composer/ | project | 5 |
| The Guardian – White Night Reimagined 2019 | https://www.eventengineering.com.au/project/the-guardian-white-night-reimagined-2019/ | project | 4 |
| The Meat Chandelier | https://www.eventengineering.com.au/project/the-meat-chandelier/ | project | 10 |
| The QVB Memory Lock | https://www.eventengineering.com.au/project/the-qvb-memory-lock/ | project | 6 |
| The Voice – Australia | https://www.eventengineering.com.au/project/the-voice-australia/ | project | 9 |
| The Walking Dead Season Launch | https://www.eventengineering.com.au/project/walking-dead-season-launch/ | project | 7 |
| Tiffany & Co.’s HardWear collection launch in Sydney | https://www.eventengineering.com.au/project/tiffany-co-s-hardwear-collection-launch-sydney/ | project | 8 |
| Todd Sampson’s Life on the Line | https://www.eventengineering.com.au/project/todd-sampsons-life-line/ | project | 8 |
| Tsunami 2011 – Janet Echelman | https://www.eventengineering.com.au/project/tsunami-2011-janet-echelman/ | project | 6 |
| Unbroken | https://www.eventengineering.com.au/project/unbroken/ | project | 11 |
| Vector Lights on Auckland Bridge | https://www.eventengineering.com.au/project/vector-lights-auckland-bridge/ | project | 1 |
| VIVID 2025 | https://www.eventengineering.com.au/project/vivid-2025/ | project | 11 |
| Vivid Sydney 2017 | https://www.eventengineering.com.au/project/vivid-sydney-2017/ | project | 27 |
| Vivid Sydney 2018 | https://www.eventengineering.com.au/project/vivid-sydney-2018/ | project | 43 |
| Waterfall – Lucas Grogan | https://www.eventengineering.com.au/project/lucas-grogan-waterfall/ | project | 12 |
| Whitewash | https://www.eventengineering.com.au/project/whitewash/ | project | 10 |
| Wintergarden – Jade Oakley | https://www.eventengineering.com.au/project/wintergarden-jade-oakley/ | project | 11 |
| Woodford Folk Festival | https://www.eventengineering.com.au/project/woodford-folk-festival/ | project | 6 |
| World’s Largest Jewellery Box – Pandora | https://www.eventengineering.com.au/project/worlds-largest-jewellery-box-pandora/ | project | 4 |
| Woven Sky – Cave Urban | https://www.eventengineering.com.au/project/woven-sky-cave-urban/ | project | 11 |
| Yayoi Kusama x Louis Vuitton | https://www.eventengineering.com.au/project/yayoi-kusama-x-louis-vuitton/ | project | 11 |

### News Posts (11)

| Title | Current URL | Type | Images |
|---|---|---|---:|
| CLIFF | https://www.eventengineering.com.au/cliff-project-highlight/ | news post | 10 |
| DARK MOFO 2025 | https://www.eventengineering.com.au/dark-mofo-2025/ | news post | 3 |
| EUCALYPT CANOPIES | https://www.eventengineering.com.au/test-post-copy-copy/ | news post | 5 |
| GIRLS NIGHT OUT | https://www.eventengineering.com.au/girls-night-out/ | news post | 4 |
| SEEDS OF FLIGHT | https://www.eventengineering.com.au/seeds-of-flight/ | news post | 4 |
| SQUID GAMES | https://www.eventengineering.com.au/squid-games/ | news post | 3 |
| SYDNEYS SUPER TUNNELS | https://www.eventengineering.com.au/sydneys-super-tunnels/ | news post | 2 |
| THE CUSHION HOUSE | https://www.eventengineering.com.au/the-cushion-house/ | news post | 6 |
| THE LAND AROUND US | https://www.eventengineering.com.au/the-land-around-us/ | news post | 3 |
| VIVID 2025 | https://www.eventengineering.com.au/vivid-2025/ | news post | 3 |
| YIMALIKO MAKORO | https://www.eventengineering.com.au/test-post-copy-2/ | news post | 6 |

### Taxonomy archives (23)

| Title | Current URL | Type | Items |
|---|---|---|---:|
| News | https://www.eventengineering.com.au/news/ | news category | 11 |
| Uncategorized | https://www.eventengineering.com.au/uncategorized/ | news category | 0 |
| Art & Architecture | https://www.eventengineering.com.au/project_category/art-architecture/ | project category | 34 |
| Caroline Rothwell | https://www.eventengineering.com.au/project_category/caroline-rothwell/ | project category | 2 |
| Cave Urban | https://www.eventengineering.com.au/project_category/cave-urban/ | project category | 5 |
| Event Home Page | https://www.eventengineering.com.au/project_category/event-home-page/ | project category | 57 |
| Events | https://www.eventengineering.com.au/project_category/events/ | project category | 31 |
| Extreme Events | https://www.eventengineering.com.au/project_category/extreme-events/ | project category | 6 |
| Film | https://www.eventengineering.com.au/project_category/film/ | project category | 4 |
| Fitouts | https://www.eventengineering.com.au/project_category/fitouts/ | project category | 3 |
| Housing | https://www.eventengineering.com.au/project_category/housing/ | project category | 0 |
| Permanent Public Art | https://www.eventengineering.com.au/project_category/permanent-public-art/ | project category | 11 |
| Stages | https://www.eventengineering.com.au/project_category/stages/ | project category | 6 |
| Temporary Public Art | https://www.eventengineering.com.au/project_category/temporary-public-art/ | project category | 8 |
| TV | https://www.eventengineering.com.au/project_category/tv/ | project category | 10 |
| Continuum | https://www.eventengineering.com.au/project_tag/continuum/ | project tag | 3 |
| Magic Circle | https://www.eventengineering.com.au/project_tag/magic-circle/ | project tag | 0 |
| Mikala Dwyer | https://www.eventengineering.com.au/project_tag/mikala-dwyer/ | project tag | 3 |
| Mobius | https://www.eventengineering.com.au/project_tag/mobius/ | project tag | 3 |
| Permanent Public Art | https://www.eventengineering.com.au/project_tag/permanent-public-art/ | project tag | 3 |
| Public Art | https://www.eventengineering.com.au/project_tag/public-art/ | project tag | 3 |
| Sculpture | https://www.eventengineering.com.au/project_tag/sculpture/ | project tag | 6 |
| Tile | https://www.eventengineering.com.au/project_tag/tile/ | project tag | 6 |

## URLs that need redirects

Every public URL on the current site. New URLs are left blank until the new site's URL structure is decided. Media URLs (`/wp-content/uploads/…`) are not listed. If image paths change, add a single pattern rule rather than one redirect per file.

| Current URL | Type | New URL | Notes |
|---|---|---|---|
| https://www.eventengineering.com.au/ | page | |  |
| https://www.eventengineering.com.au/about/ | page | |  |
| https://www.eventengineering.com.au/awards-qualifications/ | page | |  |
| https://www.eventengineering.com.au/careers/ | page | |  |
| https://www.eventengineering.com.au/clients-people-we-work-with/ | page | |  |
| https://www.eventengineering.com.au/contact-us-2/ | page | | `-2` slug |
| https://www.eventengineering.com.au/dilapidation-reports-2/ | page | | `-2` slug |
| https://www.eventengineering.com.au/engineering-portfolio/ | page | |  |
| https://www.eventengineering.com.au/engineering-services/ | page | |  |
| https://www.eventengineering.com.au/engineering-services/charity-work/ | page | |  |
| https://www.eventengineering.com.au/events/ | page | |  |
| https://www.eventengineering.com.au/film-tv/ | page | |  |
| https://www.eventengineering.com.au/high-risk-works-and-specialist-rigging-design/ | page | |  |
| https://www.eventengineering.com.au/news-2/ | page | | `-2` slug |
| https://www.eventengineering.com.au/popup-temporary-structures/ | page | |  |
| https://www.eventengineering.com.au/privacy-policy/ | page | |  |
| https://www.eventengineering.com.au/project-management/ | page | |  |
| https://www.eventengineering.com.au/public-art-maintenance-2/ | page | | `-2` slug |
| https://www.eventengineering.com.au/public-art/ | page | |  |
| https://www.eventengineering.com.au/reporting/ | page | |  |
| https://www.eventengineering.com.au/residential-alterations-additions/ | page | |  |
| https://www.eventengineering.com.au/thank-you/ | page | |  |
| https://www.eventengineering.com.au/vivid-sydney-2017/ | page | |  |
| https://www.eventengineering.com.au/vivid-sydney-2018/ | page | |  |
| https://www.eventengineering.com.au/vivid-sydney-2019/ | page | |  |
| https://www.eventengineering.com.au/vivid-sydney-2022/ | page | |  |
| https://www.eventengineering.com.au/vivid-sydney-2023/ | page | |  |
| https://www.eventengineering.com.au/world-records-patents/ | page | |  |
| https://www.eventengineering.com.au/damian-ferrari/ | team member | |  |
| https://www.eventengineering.com.au/jeremy-sparks/ | team member | |  |
| https://www.eventengineering.com.au/michael-sheehy/ | team member | |  |
| https://www.eventengineering.com.au/morgan-sheehy/ | team member | |  |
| https://www.eventengineering.com.au/reinaldo-tucki/ | team member | |  |
| https://www.eventengineering.com.au/tatiana-bolshakova/ | team member | |  |
| https://www.eventengineering.com.au/project/207196/ | project | |  |
| https://www.eventengineering.com.au/project/207304/ | project | |  |
| https://www.eventengineering.com.au/project/adele-concert-main-stage-video-pa-towers/ | project | |  |
| https://www.eventengineering.com.au/project/always-at-barangaroo-reserve/ | project | |  |
| https://www.eventengineering.com.au/project/apollo-11-at-barangaroo/ | project | |  |
| https://www.eventengineering.com.au/project/art-and-about-sydney-h20-water-bar/ | project | |  |
| https://www.eventengineering.com.au/project/australias-next-top-model/ | project | |  |
| https://www.eventengineering.com.au/project/avo-condo/ | project | |  |
| https://www.eventengineering.com.au/project/big-red-bash-kfc-food-truck-activation/ | project | |  |
| https://www.eventengineering.com.au/project/bowl-a-rama-bondi-beach-2016/ | project | |  |
| https://www.eventengineering.com.au/project/canopy-2020/ | project | |  |
| https://www.eventengineering.com.au/project/cartwheeling-youngsters-at-rhodes-foreshore/ | project | |  |
| https://www.eventengineering.com.au/project/cathedral-of-light/ | project | |  |
| https://www.eventengineering.com.au/project/cave-urban-near-kin-kin/ | project | |  |
| https://www.eventengineering.com.au/project/cave-urban-save-our-souls-bondi/ | project | |  |
| https://www.eventengineering.com.au/project/ceramic-mural-wall/ | project | |  |
| https://www.eventengineering.com.au/project/chinese-new-year-sydney-2017/ | project | |  |
| https://www.eventengineering.com.au/project/chinese-new-year-zodiacs/ | project | |  |
| https://www.eventengineering.com.au/project/city-lights/ | project | |  |
| https://www.eventengineering.com.au/project/cliff/ | project | |  |
| https://www.eventengineering.com.au/project/cloud-nation-green-square-sydney/ | project | |  |
| https://www.eventengineering.com.au/project/cocoon-white-night-melbourne-2019/ | project | |  |
| https://www.eventengineering.com.au/project/coldplay-stage-allianz-stadium/ | project | |  |
| https://www.eventengineering.com.au/project/colour-fields-mca-pop-bar/ | project | |  |
| https://www.eventengineering.com.au/project/continuum/ | project | |  |
| https://www.eventengineering.com.au/project/creative-stage-sydney-opera-house/ | project | |  |
| https://www.eventengineering.com.au/project/daniel-boyd-macquarie-bank-commission/ | project | |  |
| https://www.eventengineering.com.au/project/dark-mofo-ogoh-ogoh-willow-tree/ | project | |  |
| https://www.eventengineering.com.au/project/food-fight/ | project | |  |
| https://www.eventengineering.com.au/project/fortune-circle/ | project | |  |
| https://www.eventengineering.com.au/project/game-thrones-premier/ | project | |  |
| https://www.eventengineering.com.au/project/george-street-christmas-wreaths/ | project | |  |
| https://www.eventengineering.com.au/project/halo-broadway-sydney/ | project | |  |
| https://www.eventengineering.com.au/project/halo-maintenance/ | project | |  |
| https://www.eventengineering.com.au/project/handball-world-cup-doha/ | project | |  |
| https://www.eventengineering.com.au/project/heart-of-bondi/ | project | |  |
| https://www.eventengineering.com.au/project/high-water/ | project | |  |
| https://www.eventengineering.com.au/project/hsbc-wynyard-fitout/ | project | |  |
| https://www.eventengineering.com.au/project/illawarra-placed-landscape/ | project | |  |
| https://www.eventengineering.com.au/project/im-a-celebrity-australia/ | project | |  |
| https://www.eventengineering.com.au/project/james-angus-omnia/ | project | |  |
| https://www.eventengineering.com.au/project/julia-bridge-cave-urban/ | project | |  |
| https://www.eventengineering.com.au/project/katy-perry-swish-swish-voice-australia/ | project | |  |
| https://www.eventengineering.com.au/project/lu-xinjian/ | project | |  |
| https://www.eventengineering.com.au/project/lucas-grogan-waterfall/ | project | |  |
| https://www.eventengineering.com.au/project/mad-max-fury-road/ | project | |  |
| https://www.eventengineering.com.au/project/madama-butterfly-floating-stage-sydney/ | project | |  |
| https://www.eventengineering.com.au/project/major-production-released-2017-2/ | project | | `-2` slug |
| https://www.eventengineering.com.au/project/major-production-released-2017/ | project | |  |
| https://www.eventengineering.com.au/project/marvel-stadium/ | project | |  |
| https://www.eventengineering.com.au/project/mercedes-benz-the-temporium/ | project | |  |
| https://www.eventengineering.com.au/project/ministry-sound-australia-sydney-residence/ | project | |  |
| https://www.eventengineering.com.au/project/nick-cave-until/ | project | |  |
| https://www.eventengineering.com.au/project/nike-battleforce-2018-docklands-studio/ | project | |  |
| https://www.eventengineering.com.au/project/nomanslanding/ | project | |  |
| https://www.eventengineering.com.au/project/non-la-lights/ | project | |  |
| https://www.eventengineering.com.au/project/obelisk-condom/ | project | |  |
| https://www.eventengineering.com.au/project/radio-nova-catapult/ | project | |  |
| https://www.eventengineering.com.au/project/reach-mardi-gras-parade-float/ | project | |  |
| https://www.eventengineering.com.au/project/renault-sport/ | project | |  |
| https://www.eventengineering.com.au/project/rhur-trienalle-germany/ | project | |  |
| https://www.eventengineering.com.au/project/road-to-nowhere/ | project | |  |
| https://www.eventengineering.com.au/project/samsung-at-telstra-vantage/ | project | |  |
| https://www.eventengineering.com.au/project/samsung-slideliner-bledisloe-cup/ | project | |  |
| https://www.eventengineering.com.au/project/samsung-slideliner-real-madrid/ | project | |  |
| https://www.eventengineering.com.au/project/sculpture-sea-golden-hour/ | project | |  |
| https://www.eventengineering.com.au/project/sharyn-egans-flannel-flowers/ | project | |  |
| https://www.eventengineering.com.au/project/shellharbour-workers-club-fitout/ | project | |  |
| https://www.eventengineering.com.au/project/shelter-of-hollows/ | project | |  |
| https://www.eventengineering.com.au/project/soaring-dragon/ | project | |  |
| https://www.eventengineering.com.au/project/spectrum-now-festival-2016/ | project | |  |
| https://www.eventengineering.com.au/project/spider-descent-australian-museum/ | project | |  |
| https://www.eventengineering.com.au/project/spiders-alive-deadly-installation/ | project | |  |
| https://www.eventengineering.com.au/project/squid-game-doll/ | project | |  |
| https://www.eventengineering.com.au/project/swing-turpin-crawford/ | project | |  |
| https://www.eventengineering.com.au/project/tafe-ultimo-rigging-scaffold/ | project | |  |
| https://www.eventengineering.com.au/project/taylor-swift-australian-tour/ | project | |  |
| https://www.eventengineering.com.au/project/the-big-adventure-channel-7/ | project | |  |
| https://www.eventengineering.com.au/project/the-centenary-exhibition-anzac-memorial/ | project | |  |
| https://www.eventengineering.com.au/project/the-composer/ | project | |  |
| https://www.eventengineering.com.au/project/the-guardian-white-night-reimagined-2019/ | project | |  |
| https://www.eventengineering.com.au/project/the-meat-chandelier/ | project | |  |
| https://www.eventengineering.com.au/project/the-qvb-memory-lock/ | project | |  |
| https://www.eventengineering.com.au/project/the-voice-australia/ | project | |  |
| https://www.eventengineering.com.au/project/tiffany-co-s-hardwear-collection-launch-sydney/ | project | |  |
| https://www.eventengineering.com.au/project/todd-sampsons-life-line/ | project | |  |
| https://www.eventengineering.com.au/project/tsunami-2011-janet-echelman/ | project | |  |
| https://www.eventengineering.com.au/project/unbroken/ | project | |  |
| https://www.eventengineering.com.au/project/vector-lights-auckland-bridge/ | project | |  |
| https://www.eventengineering.com.au/project/vivid-2025/ | project | |  |
| https://www.eventengineering.com.au/project/vivid-sydney-2017/ | project | |  |
| https://www.eventengineering.com.au/project/vivid-sydney-2018/ | project | |  |
| https://www.eventengineering.com.au/project/walking-dead-season-launch/ | project | |  |
| https://www.eventengineering.com.au/project/whitewash/ | project | |  |
| https://www.eventengineering.com.au/project/wintergarden-jade-oakley/ | project | |  |
| https://www.eventengineering.com.au/project/woodford-folk-festival/ | project | |  |
| https://www.eventengineering.com.au/project/worlds-largest-jewellery-box-pandora/ | project | |  |
| https://www.eventengineering.com.au/project/woven-sky-cave-urban/ | project | |  |
| https://www.eventengineering.com.au/project/yayoi-kusama-x-louis-vuitton/ | project | |  |
| https://www.eventengineering.com.au/cliff-project-highlight/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/dark-mofo-2025/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/girls-night-out/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/seeds-of-flight/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/squid-games/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/sydneys-super-tunnels/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/test-post-copy-2/ | news post | | test-style slug: pick a real slug; `-2` slug; not in sitemap |
| https://www.eventengineering.com.au/test-post-copy-copy/ | news post | | test-style slug: pick a real slug; not in sitemap |
| https://www.eventengineering.com.au/the-cushion-house/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/the-land-around-us/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/vivid-2025/ | news post | | not in sitemap |
| https://www.eventengineering.com.au/project/ | archive (sitemap only) | | post type archive, not returned by the API |
| https://www.eventengineering.com.au/footer/ | page (skipped) | | layout page: redirect to `/` or return 410 |
| https://www.eventengineering.com.au/news/ | news category | |  |
| https://www.eventengineering.com.au/project_category/art-architecture/ | project category | |  |
| https://www.eventengineering.com.au/project_category/caroline-rothwell/ | project category | |  |
| https://www.eventengineering.com.au/project_category/cave-urban/ | project category | |  |
| https://www.eventengineering.com.au/project_category/event-home-page/ | project category | |  |
| https://www.eventengineering.com.au/project_category/events/ | project category | |  |
| https://www.eventengineering.com.au/project_category/extreme-events/ | project category | |  |
| https://www.eventengineering.com.au/project_category/film/ | project category | |  |
| https://www.eventengineering.com.au/project_category/fitouts/ | project category | |  |
| https://www.eventengineering.com.au/project_category/housing/ | project category | | empty |
| https://www.eventengineering.com.au/project_category/permanent-public-art/ | project category | |  |
| https://www.eventengineering.com.au/project_category/stages/ | project category | |  |
| https://www.eventengineering.com.au/project_category/temporary-public-art/ | project category | |  |
| https://www.eventengineering.com.au/project_category/tv/ | project category | |  |
| https://www.eventengineering.com.au/project_tag/continuum/ | project tag | |  |
| https://www.eventengineering.com.au/project_tag/magic-circle/ | project tag | | empty |
| https://www.eventengineering.com.au/project_tag/mikala-dwyer/ | project tag | |  |
| https://www.eventengineering.com.au/project_tag/mobius/ | project tag | |  |
| https://www.eventengineering.com.au/project_tag/permanent-public-art/ | project tag | |  |
| https://www.eventengineering.com.au/project_tag/public-art/ | project tag | |  |
| https://www.eventengineering.com.au/project_tag/sculpture/ | project tag | |  |
| https://www.eventengineering.com.au/project_tag/tile/ | project tag | |  |
| https://www.eventengineering.com.au/uncategorized/ | news category | | empty |

### Redirects the live site already has

Found while checking content links. Ignores trailing-slash-only redirects. Carry these over so old links keep working. The server or Yoast redirect manager may hold more, which needs WP admin access to export.

| Old URL | Currently redirects to | New URL |
|---|---|---|
| https://www.eventengineering.com.au/CONTACT-US | https://www.eventengineering.com.au/contact-us-2/ | |
| https://www.eventengineering.com.au/author/brema/ | https://www.eventengineering.com.au | |
| https://www.eventengineering.com.au/author/holiday/ | https://www.eventengineering.com.au | |
| https://www.eventengineering.com.au/contact-us | https://www.eventengineering.com.au/contact-us-2/ | |
| https://www.eventengineering.com.au/contact-us/ | https://www.eventengineering.com.au/contact-us-2/ | |
| https://www.eventengineering.com.au/home | https://www.eventengineering.com.au/ | |

### Old URLs that 404 but are still linked

These appear to be URLs from an earlier version of the site. Consider redirecting them to the matching service page.

| Old URL | Linked from | New URL |
|---|---|---|
| https://www.eventengineering.com.au/film-production/ | https://www.eventengineering.com.au/project/marvel-stadium/ | |
| https://www.eventengineering.com.au/rigging-theatre-stages/ | https://www.eventengineering.com.au/project/marvel-stadium/ | |
| https://www.eventengineering.com.au/services/commercial-fitouts/ | https://www.eventengineering.com.au/project/marvel-stadium/ | |
| https://www.eventengineering.com.au/structural-event-engineering-services/ | https://www.eventengineering.com.au/project/halo-broadway-sydney/<br>https://www.eventengineering.com.au/project/marvel-stadium/ | |
| https://www.eventengineering.com.au/structural-event-engineering-sydney/ | https://www.eventengineering.com.au/project/halo-broadway-sydney/<br>https://www.eventengineering.com.au/project/marvel-stadium/ | |
| https://www.eventengineering.com.au/temporary-permanent-public-artwork/ | https://www.eventengineering.com.au/project/marvel-stadium/ | |
