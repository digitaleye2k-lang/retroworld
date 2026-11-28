# RETRO WORLD shared sound library

Real recorded sound effects every game can use. Trimmed, normalized mono MP3 (~1 MB total).

## How to use

```html
<script src="../../assets/rw-sfx.js"></script>   <!-- path from games/<game>/ or games/cartridges/ -->
```
```js
RWSFX.use(audioCtx, sfxGainNode);         // optional: share the game's context and volume bus
RWSFX.preload(['gun_rifle','punch1']);    // decode early (call once audio starts)
if (!RWSFX.play('gun_rifle', {vol:.6, vary:.06})) synthFallback();  // false while still loading
RWSFX.play('pump_rack', {vol:.4, at:.3});  // schedule after a delay
// options: vol, rate, vary (random pitch +-), at (seconds), pan (-1..1), gap (min seconds between repeats), dest (AudioNode)
```

Sources: Snake's Authentic Gun Sounds, 400 Sounds Pack, 96 Extra SFX (supplied by the site owner). `gun_shotgun` and `gun_minigun` are layered/pitched from the rifle recordings.

## Guns

`gun_ak`, `gun_auto`, `gun_auto_heavy`, `gun_burst`, `gun_heavy`, `gun_minigun`, `gun_pistol`, `gun_pistol2`, `gun_rifle`, `gun_rifle_tail`, `gun_shotgun`, `gun_sniper`, `gun_spray`, `gun_suppressed`

## Reloads & weapon handling

`ak_rack`, `ar_charge`, `bolt`, `lever`, `mag_in`, `mag_out`, `pistol_rack`, `pump_rack`, `rl_ak`, `rl_ar`, `rl_pump`, `shell_load`, `weapon_drop`, `weapon_equip`, `weapon_pickup`, `weapon_upgrade`

## Melee & impacts

`bone_snap`, `crunch`, `hit_muffled`, `impact_heavy`, `impact_wet`, `kick`, `punch1`, `punch2`, `punch3`, `slap`, `splat`, `swipe`, `sword_clash`, `sword_clash2`, `sword_draw`, `sword_light`, `sword_slice`, `whoosh1`, `whoosh2`

## Footsteps & landings

`land_dirt`, `land_grass`, `step_concrete1`, `step_concrete2`, `step_concrete3`, `step_concrete4`, `step_grass1`, `step_grass2`, `step_grass3`, `step_grass4`, `step_gravel1`, `step_gravel2`, `step_gravel3`, `step_gravel4`, `step_snow1`, `step_snow2`, `step_snow3`, `step_snow4`, `step_wood1`, `step_wood2`, `step_wood3`, `step_wood4`

## Cards, dice & board

`card1`, `card2`, `card3`, `card_fan`, `cardboard_hit`, `chip1`, `chip2`, `chip3`, `chips_gather`, `chips_stack`, `dice_roll1`, `dice_roll2`, `dice_roll3`, `dice_roll4`, `dice_shake`

## Match-3 cascade (pitched 1-10)

`match1`, `match10`, `match2`, `match3`, `match4`, `match5`, `match6`, `match7`, `match8`, `match9`, `match_strike`

## Sports

`applause`, `ball_kick`, `ball_kick2`, `ball_net`, `bat_hit`, `tennis_bounce`

## Pickups

`coin`, `coins`, `gem`, `heart`, `item_equip`

## Vehicles (PSX Style Cars by GGBot)

`car2_engine_loop`, `car2_engine_start_up`, `car2_engine_turning_off`, `car_acceleration`, `car_acceleration_2`, `car_door_close`, `car_door_open`, `car_engine_loop`, `car_engine_loop_2`, `car_engine_start_up`, `car_engine_turning_off`, `car_hood_close`, `car_hood_open`, `car_horn`, `car_parking_brake`, `car_trunk_open`, `card1`, `card2`, `card3`, `card_fan`, `cardboard_hit`

## Environment & objects

`bird`, `bricks`, `chest_open`, `clothing`, `cough`, `crow`, `crows`, `door_break`, `door_close`, `door_creak`, `door_open`, `fire_light`, `glass_ping`, `gulp`, `hydraulic`, `industrial_close`, `industrial_open`, `keys`, `lock_pick`, `lock_unlock`, `map_open`, `metal_clang`, `metal_tap`, `munch`, `page_turn`, `paper`, `pencil`, `shovel`, `splash`, `stone_rumble`, `switch_on`, `water_splash`, `whistle`, `wood_creak`, `wood_drop`, `zipper`

## Added from the 400 Sounds Pack (round 2)

### UI clicks, pops & toggles

`btn_press`, `btn_press2`, `finger_click`, `pop1`, `pop2`, `pop3`, `pop4`, `snap`, `toggle_off`, `toggle_on`, `ui_cancel`, `ui_click_off`, `ui_click_on`, `ui_complete`, `ui_confirm`, `ui_confirm_sci`, `ui_disallow`, `ui_error`, `ui_error_sci`, `ui_hover`, `ui_select1`, `ui_select2`, `ui_select3`, `ui_select4`, `ui_select_big`, `ui_select_sci`, `ui_warning`

### Retro 8-bit (jumps, coins, power-ups, hurts, explosions)

`retro_coin`, `retro_coin2`, `retro_coin3`, `retro_coin4`, `retro_explosion_large`, `retro_explosion_medium`, `retro_explosion_quick`, `retro_explosion_small`, `retro_fall_quick`, `retro_ghost`, `retro_grow_big`, `retro_hurt`, `retro_jump`, `retro_jump_short`, `retro_jump_square`, `retro_lose`, `retro_menu_blip`, `retro_power_down`, `retro_power_down2`, `retro_power_up`, `retro_power_up2`, `retro_punch`, `retro_throw`, `retro_undesired_effect`, `retro_wobble`

### Musical stingers — 10 instruments × 11 moods

`mus_8bit_chime`, `mus_8bit_chime_quick`, `mus_8bit_complete`, `mus_8bit_defeated`, `mus_8bit_inn`, `mus_8bit_mystery`, `mus_8bit_negative`, `mus_8bit_negative_long`, `mus_8bit_negative_quick`, `mus_8bit_positive_long`, `mus_8bit_start`, `mus_brass_chime`, `mus_brass_chime_quick`, `mus_brass_complete`, `mus_brass_defeated`, `mus_brass_inn`, `mus_brass_mystery`, `mus_brass_negative`, `mus_brass_negative_long`, `mus_brass_negative_quick`, `mus_brass_positive_long`, `mus_brass_start`, `mus_harpsichord_chime`, `mus_harpsichord_chime_quick`, `mus_harpsichord_complete`, `mus_harpsichord_defeated`, `mus_harpsichord_inn`, `mus_harpsichord_mystery`, `mus_harpsichord_negative`, `mus_harpsichord_negative_long`, `mus_harpsichord_negative_quick`, `mus_harpsichord_positive_long`, `mus_harpsichord_start`, `mus_horror_sting`, `mus_musicbox_chime`, `mus_musicbox_chime_quick`, `mus_musicbox_complete`, `mus_musicbox_defeated`, `mus_musicbox_inn`, `mus_musicbox_mystery`, `mus_musicbox_negative`, `mus_musicbox_negative_long`, `mus_musicbox_negative_quick`, `mus_musicbox_positive_long`, `mus_musicbox_start`, `mus_piano_chime`, `mus_piano_chime_quick`, `mus_piano_complete`, `mus_piano_defeated`, `mus_piano_inn`, `mus_piano_mystery`, `mus_piano_negative`, `mus_piano_negative_long`, `mus_piano_negative_quick`, `mus_piano_positive_long`, `mus_piano_start`, `mus_sitar_chime`, `mus_sitar_chime_quick`, `mus_sitar_complete`, `mus_sitar_defeated`, `mus_sitar_inn`, `mus_sitar_mystery`, `mus_sitar_negative`, `mus_sitar_negative_long`, `mus_sitar_negative_quick`, `mus_sitar_positive_long`, `mus_sitar_start`, `mus_steeldrums_chime`, `mus_steeldrums_chime_quick`, `mus_steeldrums_complete`, `mus_steeldrums_defeated`, `mus_steeldrums_inn`, `mus_steeldrums_mystery`, `mus_steeldrums_negative`, `mus_steeldrums_negative_long`, `mus_steeldrums_negative_quick`, `mus_steeldrums_positive_long`, `mus_steeldrums_start`, `mus_synthbass_chime`, `mus_synthbass_chime_quick`, `mus_synthbass_complete`, `mus_synthbass_defeated`, `mus_synthbass_inn`, `mus_synthbass_mystery`, `mus_synthbass_negative`, `mus_synthbass_negative_long`, `mus_synthbass_negative_quick`, `mus_synthbass_positive_long`, `mus_synthbass_start`, `mus_vibraphone_chime`, `mus_vibraphone_chime_quick`, `mus_vibraphone_complete`, `mus_vibraphone_defeated`, `mus_vibraphone_inn`, `mus_vibraphone_mystery`, `mus_vibraphone_negative`, `mus_vibraphone_negative_long`, `mus_vibraphone_negative_quick`, `mus_vibraphone_positive_long`, `mus_vibraphone_start`, `mus_xylophone_chime`, `mus_xylophone_chime_quick`, `mus_xylophone_complete`, `mus_xylophone_defeated`, `mus_xylophone_inn`, `mus_xylophone_mystery`, `mus_xylophone_negative`, `mus_xylophone_negative_long`, `mus_xylophone_negative_quick`, `mus_xylophone_positive_long`, `mus_xylophone_start`

### Items & pickups

`air_pump`, `ball_bounce1`, `ball_bounce2`, `book_close`, `book_open`, `broom_sweep`, `coin_collect`, `coin_jingle`, `coins_quick`, `gem_collect`, `heart_collect`, `jingle_bells`, `pencil_erase`, `pencil_scribble`

### Materials

`can_place`, `cardboard_drop`, `cardboard_push`, `cardboard_tear`, `cork_stab`, `glass_ping_big`, `glass_ping_small`, `metal_blunt`, `paper_scrunch`, `paper_tear`, `pottery_clang`, `stone_push_long`, `stone_push_medium`, `stone_push_short`, `wood_drop_s`, `wood_gather`, `wood_hollow`, `wood_pickup`

### Fun & misc

`boing`, `knock_soft`, `match_light`, `record_scratch`, `slide_click`, `slurp`, `whoosh_soft1`, `whoosh_soft2`

### Water, clock & air

`air_burst`, `clock_tick`, `clock_tock`, `gurgling`, `ice_in_water`, `water_drop`, `water_drop_synth`, `water_splashing`

### Squelches & splats

`crunch_quick`, `crunch_splat`, `splat_quick`, `squelch1`, `squelch2`, `squelch3`, `squelch4`

### Digital footsteps

`dstep_grass1`, `dstep_grass2`, `dstep_grass3`, `dstep_grass4`, `dstep_gravel1`, `dstep_gravel2`, `dstep_gravel3`, `dstep_gravel4`, `dstep_snow1`, `dstep_snow2`, `dstep_snow3`, `dstep_snow4`, `dstep_wood1`, `dstep_wood2`, `dstep_wood3`, `dstep_wood4`

Musical stinger names are `mus_<instrument>_<mood>`. Instruments: `8bit`, `brass`, `piano`, `harpsichord`, `musicbox`, `sitar`, `steeldrums`, `synthbass`, `vibraphone`, `xylophone`. Moods: `chime`, `chime_quick`, `positive_long`, `start`, `complete`, `inn`, `mystery`, `negative`, `negative_quick`, `negative_long`, `defeated`.

## Classic cartridges: automatic upgrade

`assets/rw-sfx-classic.js` gives the 51 classic cartridges that share the old synth `SFX` engine recorded sounds without touching their code: it wraps `SFX.pickup / score / success / line / fail / mismatch / jump / boom / cannon / flip` (plus per-game flavours such as punches for fighters, water for fishing games, cards for Memory Matrix). Each wrapped sound falls back to the original synth while samples load, and it respects the game's SFX on/off switch. Add it after the game's script:

```html
<script src="../../assets/rw-sfx.js"></script><script src="../../assets/rw-sfx-classic.js"></script>
```
