# Image credits

Demo imagery comes from Wikimedia Commons. Files were resized and compressed; one was cropped.
None of these images shows an identifiable face: fictional demo coaches are never illustrated with a recognisable real person.
Replace them with your own photography (or released portraits) before a public launch.

| Used as | Original title | Author | Licence | Source |
|---|---|---|---|---|
| public/demo/hero.jpg | Black boxing gloves.jpg | Airman 1st Class Kerelin Molina | Public domain | https://commons.wikimedia.org/wiki/File:Black_boxing_gloves.jpg |
| scripts/data/media/gloves-blue.jpg | Sciense Slam boxing gloves.jpg | Nikita Solovyov | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Sciense_Slam_boxing_gloves.jpg |
| scripts/data/media/boxing-gloves.jpg, public/demo/places/boxing-gloves.jpg | Lace Up Boxing Gloves.jpg | Danielaarceo123 | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Lace_Up_Boxing_Gloves.jpg |
| public/demo/gym.jpg, scripts/data/media/gym-bag.jpg | Punching Bag.jpg | Aditya Oberai | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Punching_Bag.jpg |
| scripts/data/media/kettlebell-sand.jpg | Kettlebell truebalance romeike.jpg | Detlef Romeike | CC BY-SA 2.5 | https://commons.wikimedia.org/wiki/File:Kettlebell_truebalance_romeike.jpg |
| scripts/data/media/kettlebell.jpg, public/demo/places/kettlebell.jpg | Kettlebell voor fitness 6 kg.jpg | Richardkiwi | CC BY-SA 4.0 | https://commons.wikimedia.org/wiki/File:Kettlebell_voor_fitness_6_kg.jpg |
| scripts/data/media/yoga.jpg | Joshua Tree yoga - warrior 1b.jpg | Jarek Tuszyński | CC BY-SA 3.0 | https://commons.wikimedia.org/wiki/File:Joshua_Tree_yoga_-_warrior_1b.jpg |
| scripts/data/media/running.jpg, public/demo/places/running.jpg | US Navy 091216-N-9187B-008 A runner approaches a water-station during a 15-kilometer run through the Grand Bara Desert in Djibouti.jpg | U.S. Navy photo by Mass Communication Specialist 2nd Class Joshua Bryce Bruns | Public domain | https://commons.wikimedia.org/wiki/File:US_Navy_091216-N-9187B-008_A_runner_approaches_a_water-station_during_a_15-kilometer_run_through_the_Grand_Bara_Desert_in_Djibouti.jpg |
| scripts/data/media/pilates.jpg, public/demo/places/pilates.jpg | Pilates (9956559243).jpg | Red CreaDeporte | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Pilates_(9956559243).jpg |
| scripts/data/media/alexandre.jpg (cropped: face removed) | USS Dwight D. Eisenhower Deployment 160716-N-WC455-047.jpg | Seaman Apprentice Joshua Murray | Public domain | https://commons.wikimedia.org/wiki/File:USS_Dwight_D._Eisenhower_Deployment_160716-N-WC455-047.jpg |

Licence texts: Public domain / CC0 need no attribution. CC BY and CC BY-SA images are credited above; adaptations of CC BY-SA images (the resized copies in this repository) remain under the same licence.

Map data © OpenStreetMap contributors (ODbL), tiles and styles by OpenFreeMap. Public venue listings in `scripts/data/osm-venues.json` are derived from OpenStreetMap.

V2: the base map uses OpenFreeMap's "liberty" style (derived from OSM Liberty), recoloured at runtime. Sports clubs, street workout spots and events seeded by `scripts/lib/demo-places.ts` are fictional demonstration content written for this project: they are not derived from OpenStreetMap and do not describe real organisations or real event dates.

## Noir / Volt

**Demo photos of partner places.** Four images were copied, unchanged (identical files), from `scripts/data/media/` to `public/demo/places/`, so that the fictional partner places seeded by `scripts/lib/demo-places.ts` have a photo. Each keeps the credit and the licence of its original, listed in the table above:

| Copy | Same file as | Used for the demo place |
|---|---|---|
| public/demo/places/kettlebell.jpg | scripts/data/media/kettlebell.jpg (Richardkiwi, CC BY-SA 4.0) | La Halle Athlétique |
| public/demo/places/pilates.jpg | scripts/data/media/pilates.jpg (Red CreaDeporte, CC BY 2.0) | La Fabrique du Mouvement |
| public/demo/places/running.jpg | scripts/data/media/running.jpg (U.S. Navy, public domain) | Foulée Verte |
| public/demo/places/boxing-gloves.jpg | scripts/data/media/boxing-gloves.jpg (Danielaarceo123, CC BY-SA 4.0) | Le Comptoir du Ring |

No image was downloaded for this version. The interface shows photographs in black and white or darkened; that is done in CSS at display time, the files themselves are not altered.

**Partner places, shops and online shops** seeded or defined for this version (`scripts/lib/demo-places.ts`, `src/lib/demo/partners.ts`) are fictional businesses written for this project. Their names, offers and phone numbers are invented, and no real brand is presented as a BoldUP partner.

**Logo.** The BoldUP mark (the lower-case "b" and its rising arrow) is the client's official logo, received with the brief on 2026-11-30. It was redrawn as SVG on its 100-unit grid in `src/components/brand/logo.tsx`, `public/brand/boldup-mark.svg` and `src/app/icon.svg`; the shapes and the two colours are those of the mark embedded in the client's prototypes (quoted in `docs/noir-volt/prototype-athlete.md`). The brand file itself and the two prototype files are not kept in this repository. The logo belongs to BoldUP and is not covered by the open licences above.
