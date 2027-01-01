#!/usr/bin/env python3
"""Builds play/*.html extras. Re-run after adding a game or editing the text below.
   - TOP games: full page (intro, controls, tips, screenshots)
   - every game: "More games like this" links and the view counter"""
import re,os,html,json
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
E=html.escape
# slug: (search title, meta description, intro paragraphs, controls, tips)
TOP={
'golden-word':('Large Print Word Search','Play Word free in your browser: a word search with big, easy-read letters, six themes, hints and no timer. No download.',
 ['Word is a word search made to be easy on the eyes. The letters are large, there is no timer, and a hint shows you where a word starts.','There are six themes: Garden, Kitchen, Nature, Music, Home and Travel. Pick a 7×7, 8×8 or 9×9 grid. It is part of Golden Five, a set of five calm puzzles that is also a free Android app.'],
 [('Mark a word','Swipe along it, or tap its first and last letter'),('Get help','Hint button shows the first letter of a word'),('Move on','Next Theme button')],
 ['Look for unusual letters first. A Z, J or K stands out.','On Gentle, words only run across or down. Classic and Rich add diagonals.','Words are never written backwards, so you only need to read one way.','Scan one row at a time, then one column at a time.']),
'golden-tiles':('Picture Tile Matching Game','Play Tiles free in your browser: match pairs of bright picture tiles with hints, undo and shuffle. No timer, no download.',
 ['Tiles is a picture matching game in the style of mahjong solitaire. Tap two open tiles with the same picture and they leave the board.','Bright tiles are open. Grey tiles are tucked in until a neighbour goes. Play with 16, 24 or 36 tiles. It is part of Golden Five, a set of five calm puzzles that is also a free Android app.'],
 [('Match a pair','Tap two bright tiles with the same picture'),('Get help','Hint button'),('Take back a pair','Undo button'),('Out of moves','Shuffle button')],
 ['Clear the raised tiles in the middle early. They hold down the ones beneath.','When three of the same picture are open, choose the two that free the most tiles.','Check the outer edges first. Those tiles open up the rest.','Undo is free, so try a pair and see what it opens.']),
'golden-sudoku':('Easy-Read Sudoku: 4×4, 6×6 and 9×9','Play Sudoku free in your browser with big digits: 4×4, 6×6 and 9×9 boards, hints and undo. Every puzzle has one answer.',
 ['This Sudoku uses big digits and clear colours. Fill every row, column and box with each number once.','Start with a small 4×4 board, move up to 6×6, or play a full 9×9. Every puzzle has exactly one answer. It is part of Golden Five, a set of five calm puzzles that is also a free Android app.'],
 [('Choose a square','Tap it'),('Fill it in','Tap a number below the board'),('Clear a square','Eraser button'),('Take back a move','Undo button'),('Get help','Hint button fills in one number')],
 ['Start with the row, column or box that has the fewest gaps.','A number that repeats turns red, so you can fix it straight away.','Tap a filled square to light up every copy of that number.','New to Sudoku? Solve a few 4×4 boards first. The rules are the same.']),
'golden-pairs':('Memory Card Matching Game','Play Pairs free in your browser: a calm memory card game with 6, 8 or 10 pairs, peek hints and no timer. No download.',
 ['Pairs is the classic memory card game. Turn over two cards. If the pictures match, they stay open.','Play with 6, 8 or 10 pairs. There is no timer, and the game keeps your best number of turns. It is part of Golden Five, a set of five calm puzzles that is also a free Android app.'],
 [('Turn over a card','Tap it'),('Get help','Peek Hint button rings a matching pair'),('New cards','New Deal button')],
 ['Turn over a new card first, then one you already know.','Say the picture out loud. It helps you remember where it is.','Work through the board in order, not at random.','Start with 6 pairs and move up when it feels easy.']),
'golden-chime':('Musical Memory Game','Play Chime free in your browser: listen to a tune on four pads and play it back. Each round adds a note. No download.',
 ['Chime is a gentle music memory game. Four pads play a short tune. Play it back in the same order and the next round adds one more note.','A wrong note does not end the game. The tune simply plays again. You can also replay it whenever you like. It is part of Golden Five, a set of five calm puzzles that is also a free Android app.'],
 [('Hear the tune','Play Tune button'),('Play it back','Tap the pads in the same order'),('Hear it again','Replay Tune button'),('Start again','Start Over button')],
 ['Hum along while the tune plays.','Listen as well as look. Each pad has its own note.','Group the notes in twos and threes.','Before you start, tap the pads to learn how each one sounds.']),
'pocket-snap':('One-Tap Tile Puzzle','Play Snap free in your browser: tap matching tiles to fuse them, make Beams and Novas, and clear 30 levels. Endless and daily modes. No download.',
 ['Snap is a one-tap tile puzzle. Tap any group of two or more matching tiles and they fuse into one tile of the next number, while new tiles fall in from above.','There are 30 levels, an endless mode and a daily puzzle, each on Relax, Classic or Master. Snap is part of Pocket Five, a set of five puzzles that is also a free Android app.'],
 [('Snap a group','Click or tap it'),('Move the cursor','Arrow keys or WASD, then Space or Enter'),('Undo / hint / shuffle','Z / H / X'),('Pause','P or Esc'),('Music / sound effects','U / M')],
 ['Groups of four or five make a Beam, which clears a whole row or column when you use it.','Six or more make a Nova.','The new tile appears where you tapped, so tap the tile closest to its next match.','Snaps on turns in a row build your streak. Look one move ahead before you tap.']),
'pocket-slide':('Free 2048-Style Number Puzzle','Play Slide free in your browser: a number-merging puzzle with goals of 512, 2048 or 4096, and undo. No download.',
 ['Slide is a number puzzle on a 4×4 board. Push all the tiles one way, and two equal tiles that meet join and double.','Reach 512 on Relax, 2048 on Classic or 4096 on Master. It is part of Pocket Five, a set of five puzzles that is also a free Android app.'],
 [('Slide the tiles','Arrow keys or WASD'),('On a phone','Swipe the board or use the arrow buttons'),('Undo','Z or Backspace'),('Restart','R'),('Music / sound effects','U / M')],
 ['Pick a corner for your biggest tile and keep it there.','Use mostly two directions. A third now and then is fine, the fourth usually undoes your work.','Keep big numbers next to each other so they can join in a chain.','Save Undo for the move that pulls your big tile out of its corner.']),
'pocket-drop':('Free Block Puzzle Game','Play Drop free in your browser: fit shapes onto an 8×8 board, clear rows and columns, and build combos. No download.',
 ['Drop is a calm block puzzle with no timer. You get three shapes at a time. Place them anywhere they fit on the 8×8 board, and any full row or column clears.','Play on Relax, Classic or Master. It is part of Pocket Five, a set of five puzzles that is also a free Android app.'],
 [('Place a shape','Drag it onto the board, or tap it and then tap the board'),('Put a chosen shape back','Tap it again'),('Restart','Restart button')],
 ['Look at all three shapes before you place the first one.','Keep room for a big square. It is the shape that ends most games.','Clear a line on turns in a row to build a combo.','Avoid leaving single empty squares. Few shapes can fill them.']),
'pocket-link':('Connect the Dots Path Puzzle','Play Link free in your browser: join matching dots with pipes that never cross. Three board sizes and hints. No download.',
 ['Link is a path puzzle. Draw a pipe from each coloured dot to its partner, without crossing any other pipe.','Boards are 5×5 on Relax, 6×6 on Classic and 7×7 on Master. It is part of Pocket Five, a set of five puzzles that is also a free Android app.'],
 [('Draw a pipe','Drag from a dot to its partner'),('Start the board again','Clear Paths button'),('Get help','Hint Path button draws one pipe')],
 ['Start with dots in corners and along the edges. They have the fewest ways to go.','Join neighbouring dots last if they can wait. They are easy to fit in.','Boxed in? The pipe drawn first is often the one to move.','Each colour also has its own shape, which helps if colours are hard to tell apart.']),
'pocket-flip':('Lights Out Style Logic Puzzle','Play Flip free in your browser: flip tiles and their neighbours until the whole board is gold. Hints and undo. No download.',
 ['Flip is a logic puzzle. Tapping a tile flips it and the tiles directly above, below and beside it. The stage is done when every tile is gold.','Relax uses a 4×4 board, Classic and Master 5×5. Each stage has a par, and staying close to it earns more stars. It is part of Pocket Five, a set of five puzzles that is also a free Android app.'],
 [('Flip a tile','Click or tap it'),('Take back a move','Undo button'),('Get help','Hint Tile button')],
 ['The order of your taps never matters, only which tiles you tap.','Tapping the same tile twice changes nothing, so every solution uses each tile once at most.','Work from the top row down: fix each row using the one below it.','Learn the patterns on 4×4 first.']),
'supersonic-strikers':('Car Football Game','Play Supersonic Strikers free: 3D rocket-car football in your browser. 1v1 to 4v4 against AI, four arenas and a garage. No download.',
 ['Supersonic Strikers is football with rocket cars. You drive, boost and jump around a floodlit arena and knock a giant ball into the other team\'s goal.','Pick 1v1 up to 4v4 with AI teammates and rivals on Easy, Medium or Hard, or warm up alone in Free Practice. There are four arenas (Champions, Solar Bay, Neo Tokyo and Frostpeak), and the garage lets you change your car\'s body, paint, decals, spoiler and boost flame.'],
 [('Drive and steer','WASD or arrow keys'),('Jump','Space'),('Boost','Shift, J or K'),('Drift','E or F'),('Ball camera on/off','C'),('Horn / next song','H / N'),('Reset ball (Free Practice)','R'),('Pause','P or Esc'),('On a phone','On-screen joystick, Drift, Jump and Boost buttons')],
 ['Drive over the glowing pads to refill your boost. Without it you lose most races to the ball.','Turn on the ball camera when you lose sight of the ball, and turn it off to line up a long run at goal.','Aim to hit the ball where it is going, not where it is. Arriving a moment later but straight beats arriving first at an angle.','If the game stutters, open Graphics on the start screen and choose Performance.']),
'zerotorque':('3D Racing Game with Car Tuning','Play ZEROTORQUE Beta 2.0 free in your browser: 3D circuit racing with career mode, engine tuning, weather and a livery studio. No download.',
 ['ZEROTORQUE is a 3D circuit racer with a proper garage. Start with one car, win money in career events, then buy, tune and paint your way up the grid.','Beta 2.0 has 11 cars and five circuits, career, quick race and championships, changing weather and time of day, and a Livery Studio for designing your own paint jobs.'],
 [('Drive and steer','WASD or arrow keys'),('Handbrake / drift','Space'),('Change camera','C'),('Lights / horn','L / F'),('Recover the car','R'),('Radio','B'),('Gamepad','Left stick steers, RT throttle, LT brake, B or X handbrake'),('On a phone','On-screen steering, throttle, brake and handbrake')],
 ['Brake in a straight line before the corner, then get back on the throttle as you turn out of it.','For a drift, tap the handbrake on the way in and hold the throttle. Letting go of the throttle ends the slide.','Rain means longer braking distances. Slow down earlier than you think you need to.','Spend your first winnings on tuning the car you have before buying a new one.']),
'iron-veil':('Stealth Tactics Game','Play IRON VEIL free in your browser: a WW2 stealth tactics game with six specialists and six missions. Pause, plan and sneak. No download.',
 ['IRON VEIL is a stealth tactics game set in 1943. You guide a small team of specialists past guards and patrols, and you win by not being seen.','Each guard has a visible cone of sight, and you can pause at any time to plan. The six missions start at Quiet Harbour and go on to Fuel Depot, The Veil Castle, Night Rail, Cliffside Garrison and Operation Long Night.'],
 [('Select a specialist','1 to 6, or drag a box'),('Move','Right-click the ground'),('Queue a route','Hold Shift and right-click'),('Pause and plan','Space'),('Crouch','X'),('Use skill','Q'),('Peek at vision cones','Hold H'),('Danger zone overlay','Z'),('On a phone','Tap to select and move, drag two fingers to pan, pinch to zoom')],
 ['Pause first, then look at every vision cone before anyone moves.','Pip can throw a pebble to turn a guard\'s head. Use the moment to slip past or let Rook get behind him.','Always hide knocked-out guards in a hedge or crate. A body in the open raises the alarm.','In snow your team leaves footprints that guards can follow. Crouch when you cross a patrol lane.']),
'neon-runner':('Gravity Platformer Demo','Play the NEON//RUNNER demo free in your browser: a comic-book platformer with gravity flips, combos and a giant boss. No download.',
 ['NEON//RUNNER is a fast comic-book platformer. You are Kai, a courier with a stolen gravity core, racing over neon rooftops with VANTEX robots behind you.','Flip gravity to run on ceilings, wall-run up cyan walls, chain punches and slams, and reach the Sentinel boss. This is a demo sent in by a player, covering Level 01: The Neon District.'],
 [('Move','A / D or arrow keys'),('Jump / double jump','Space, twice in the air'),('Dash / slide','Shift / S or Down'),('Flip gravity','E'),('Light and heavy attack','J / K'),('Ranged slash','L (uses energy)'),('Gravity blast','F (uses energy)'),('Pause','Esc')],
 ['Hold towards a cyan wall to run up it, then press Space to leap off.','Stuck at a hazard? Look up. If there is a ceiling, flip gravity and walk over it.','Save energy for the gravity blast when several robots close in.','Core shards you collect in any run count towards upgrades, so failed runs still help.']),
'crownstone':('Free Match-3 Jewel Game','Play Crownstone free in your browser: a match-3 jewel game with Classic, Blitz and Zen modes and special gems. No download, no lives to wait for.',
 ['Crownstone is a jewel-matching puzzle on an 8×8 board. Swap two neighbouring gems to line up three or more of a colour, and watch the ones above fall into place.','Classic climbs through levels until no moves are left, Blitz is a race against the clock, and Zen has no pressure at all. There are no lives or waiting timers.'],
 [('Swap gems','Click or tap one gem, then its neighbour, or drag'),('Get a hint','Hint button'),('Pause','P or Esc'),('On a phone','Tap or swipe')],
 ['Match four in a row to make a Flame gem, which explodes when you match it.','Match five in an L or T shape to make a Star gem.','Match five in a straight line to make a Hypercube. Swap it with any gem to clear that colour.','Work near the bottom of the board. More gems fall, so you get more free chain reactions.']),
'grandmaster-chess':('Play Chess Online Free vs Computer','Play chess free in your browser against the computer or a friend. Three difficulty levels, clocks, hints and undo. No download or sign-up.',
 ['Grandmaster Chess is full-rules chess you can start in a few seconds. Play the computer on Easy, Medium or Hard, or pass the device to a friend.','Castling, en passant and promotion all work. Choose untimed play or a clock (10+0, 5+3 or 3+2), and use the move log, hints and undo to learn from your mistakes.'],
 [('Move a piece','Click or tap it, then the square'),('Hint / undo','Buttons beside the board'),('Turn the board round','Flip button'),('Pause','Esc')],
 ['Move your centre pawns first, then bring out knights and bishops.','Castle early. Most quick losses come from a king left in the middle.','Before every move, ask what your opponent\'s last move attacks.','Use Hint after choosing your own move and compare the two. It teaches more than following it.']),
'imperial-snooker':('Free Online Snooker Game','Play snooker free in your browser: full 15-red frames, Six-Red, Shoot-Out and 147 practice, against AI or a friend. No download.',
 ['Imperial Snooker is a top-down snooker game with real ball physics, spin and full rules, set in a candle-lit billiard room.','There are seven modes: Classic 15-Red, Six-Red, Ten-Red, Shoot-Out, Snooker Plus, Power Snooker and 147 Break Practice. Play the AI on three levels or a friend on the same device.'],
 [('Aim','Move the pointer, or Left and Right (hold Shift for fine aim)'),('Shot power','Power slider, or Up and Down'),('Play the shot','Space, Enter or the strike button'),('Add spin','Drag on the cue-ball control'),('Pause','P or Esc')],
 ['Pot a red, then a colour, then a red again. Colours come back until all the reds are gone.','Think about where the white will stop. An easy pot with no next shot ends your break.','Use bottom (screw) spin to pull the white back and top spin to follow through.','New to snooker? Start with Six-Red. Frames are short and the rules are the same.']),
'royal-spider':('Free Spider Solitaire','Play Spider Solitaire free in your browser with 1, 2 or 4 suits, plus quick Spiderette. Undo, hints and big clear cards. No download.',
 ['Royal Spider is Spider Solitaire with large, clear cards. Build runs from King down to Ace in one suit, and each finished run leaves the table. Clear them all to win.','Choose 1, 2 or 4 suits with 104 cards, or Spiderette, a quicker 7-column game with 52 cards.'],
 [('Move cards','Drag, or tap a card'),('Deal a new row','Space or D'),('Undo','Z'),('Hint','H'),('Mute / pause','M / P'),('On a phone','Tap or drag')],
 ['You can stack any suit in descending order, but only cards of the same suit move together. Stay in suit when you can.','Empty a column as early as possible. An empty column is the most useful thing on the table.','Turn over face-down cards before tidying up the ones you can see.','Deal a new row only when you have run out of useful moves.','Win on 1 suit first, then try 2. Four suits is very hard.']),
'royal-rally':('3D Table Tennis Game','Play 3D table tennis free in your browser. Spin, smash and win best-of-3 matches against AI or a friend. No download.',
 ['Royal Rally is 3D table tennis under arena lights. Your bat follows your mouse or finger, and how you move it decides the speed and spin of the shot.','Play best of 3, a single set to 11, or Rally Run to see how long you can keep the ball going. Face the AI on three levels or a friend on the same device.'],
 [('Move the bat','Move the mouse or slide your finger'),('Serve','Space, Enter or tap'),('Hit harder','Swing forward as the ball arrives'),('Add spin','Swipe sideways through the ball'),('Pause','P or Esc')],
 ['Get behind the ball first, then swing. Late swings go wide.','Save smashes for high balls. A flat ball smashed usually hits the net.','Send the AI to one side, then play the next ball to the other.','Use Rally Run to practise timing before a full match.']),
'blade-dojo':('Fruit Slicing Game','Play Blade Dojo free in your browser: slice flying fruit with a katana in Classic, Zen and Arcade modes. Works on phones. No download.',
 ['Blade Dojo is a fruit-slicing game. Fruit flies up, you swipe through it, and one long swipe through several pieces scores a combo.','Classic gives you three lives and iron bombs to avoid. Zen is 90 seconds with no bombs. Arcade is a 60-second blitz with special bananas. There are four blades to choose from.'],
 [('Slice','Hold the mouse button and swipe, or swipe with a finger'),('Pause','Esc or the pause button')],
 ['Wait half a second for fruit to bunch up, then cut it all in one swipe.','In Classic, short careful swipes near bombs are safer than long ones.','Look out for special bananas in Arcade. They are worth breaking a combo for.','Learn the timing in Zen, where nothing can end your run early.']),
'viper-3d':('3D Snake Game','Play a free 3D snake game in your browser. Classic, Portals and relaxed Zen modes, with two camera views. No download.',
 ['Viper 3D is the classic snake game in a 3D temple arena. Eat apples, grow longer, and don\'t hit a wall or your own tail.','Classic has solid walls. Portals adds paired warp gates and stone pillars. Zen lets you pass through the edges and come out on the other side.'],
 [('Turn','WASD or arrow keys'),('Change camera','C'),('Pause','P or Esc'),('On a phone','Swipe or use the on-screen pad')],
 ['Eat quickly. Apples eaten close together build a combo.','Once you are long, move in tidy rows, as if mowing a lawn.','Switch to the overhead camera when space gets tight.','In Portals, check where the other gate comes out before you go in.']),
'royal-siege':('Catapult Castle Game','Play Royal Siege free in your browser: a catapult physics game with six castles and four siege orbs. No download.',
 ['Royal Siege is a catapult game. Pull back, let go, and bring down castles built of timber, ice and stone.','There are six castles, from Timber Outpost to Royal Crown Keep. You get a set of orbs for each: Ruby Orb, Solar Bolt, Sapphire Trio and Mortar Keg. The fewer you use, the more stars you win.'],
 [('Aim and fire','Drag back from the catapult and let go'),('Use the orb\'s power','Space, click or tap while it is flying'),('Restart the castle','R'),('Pause','P or Esc')],
 ['Aim low. Knocking out a bottom pillar brings down everything above it.','Tap mid-flight with the Sapphire Trio to split it into three. It is great against ice.','Keep the Mortar Keg for stone. It hits hardest.','See a powder keg? Hit that first and let it do the work.']),
'resonance':('Free Falling Blocks Puzzle','Play Resonance free in your browser: a falling-blocks puzzle with hold, ghost piece and a time-freezing Zone meter. No download.',
 ['Resonance is a falling-blocks puzzle set to music. Fit the shapes together, complete lines, and fill the Zone meter to freeze time and clear a huge stack in one go.','Journey takes you through five stages, Marathon gets faster and faster, and Zen keeps a gentle pace.'],
 [('Move','Left and Right, or A and D'),('Rotate','Up, W or X (Q for the other way)'),('Soft drop / hard drop','Down / Space'),('Hold a piece','C'),('Start the Zone','Z or Shift'),('Pause','P or Esc'),('On a phone','On-screen buttons')],
 ['Keep one column at the edge clear for the long piece.','Put an awkward piece on hold instead of spoiling a flat stack.','Start the Zone when your stack is high. That is when it pays most.','Avoid covered holes. One hole costs more than an uneven top.']),
'skycrest':('Free One-Button Flying Game','Play Skycrest free in your browser: a one-button flying game with four songbirds, coins and shields. Works on phones. No download.',
 ['Skycrest is a one-button flying game. Tap to flap, glide through the gaps between the pillars, and see how far you get.','Classic Flight has steady pillars and sun coins. Tempest Skies adds moving pillars and gusts of wind. There are four songbirds to fly.'],
 [('Flap','Space, Up, W, click or tap'),('Pause','P or Esc')],
 ['Use small, regular taps. Big climbs lead to big drops.','Look at the next gap, not at your bird.','A wind shield saves you from one crash, so take it when it is safe to reach.','Skip a coin if it pulls you off line. Distance matters more.']),
'naval-battleships':('Play Battleships Online Free','Play Battleships free in your browser against a clever AI. Classic one-shot turns or Salvo mode. No download or sign-up.',
 ['Naval Battleships is the pen-and-paper classic. Hide five ships on your grid, then take turns firing at the enemy\'s until one fleet is sunk.','Classic gives one shot per turn. In Salvo you get one shot for every ship you still have afloat. The fleet is a Carrier (5 squares), Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2).'],
 [('Place a ship','Click or tap the grid'),('Turn a ship','Rotate button or right-click'),('Place ships for me','Auto button'),('Fire','Click or tap an enemy square')],
 ['Fire in a chequerboard pattern. Every ship covers at least two squares, so you can skip half the grid.','After a hit, try the four squares around it, then follow the line.','Don\'t line your ships along the edges every time.','In Salvo, sink a damaged ship quickly. It takes away one of the enemy\'s shots.']),
'imperial-pinball':('Free Online Pinball','Play pinball free in your browser: multiball, ramps, kickback and nudge on an ornate gold table. No download.',
 ['Imperial Pinball is a full pinball table with bumpers, ramps, targets and multiball.','Royal Arcana is the classic three-ball game. Multiball Frenzy starts at double score with the lock already lit.'],
 [('Left flipper','Left arrow, A or Z'),('Right flipper','Right arrow, D or /'),('Plunger','Hold and release Space, Down or Enter'),('Nudge the table','Up or W'),('Mute / pause','M / P'),('On a phone','Tap the left and right buttons')],
 ['Hit the C, R and N lanes at the top to raise your bonus, up to 8×.','Shoot the Skyway Ramp or the gold targets to light Lock.','Lock two balls in the Royal Vault to start 3-ball Multiball.','Use one flipper at a time. Flipping both leaves a gap in the middle.','Nudge gently. Too much tilts the table.']),
'neon-rift':('Neon Twin-Stick Shooter','Play Neon Rift free in your browser: a neon twin-stick shooter where the enemies move to the music. Two versions, boss fights. No download.',
 ['Neon Rift is a twin-stick shooter on a glowing grid that bends with every explosion. Enemies arrive on the beat, and the score doubles while the bass hits.','Two versions are included: 2.0 with dash, beat bombs and prism lasers, and the original 1.0 with its NEXUS boss fights.'],
 [('Move','WASD or left stick'),('Aim and fire','Mouse, arrow keys or right stick'),('Bomb','Space, B or right-click'),('Pause / mute','P / M'),('On a phone','Left thumb moves, right thumb aims and fires')],
 ['Keep moving in wide circles. Corners are where runs end.','Collect the geoms that enemies drop. They raise your multiplier.','Set off a bomb on the beat for a perfect-bomb bonus.','Use the quiet parts of the song to reposition.']),
'hellbyte-93':('Free 90s Style FPS','Play Hellbyte \'93 free in your browser: a retro DOS-style first-person shooter with eight levels and seven weapons. No download.',
 ['Hellbyte \'93 is a first-person shooter in the style of early-90s DOS games. You are the last marine at a Mars mining outpost, and something has answered the drill.','Fight through eight levels with seven weapons, coloured keycard doors, secrets and six kinds of demon, then face the final boss. It contains fantasy violence and blood.'],
 [('Move and strafe','WASD'),('Look and turn','Mouse or arrow keys'),('Fire','Click or Ctrl'),('Open doors','E or Space'),('Choose a weapon','1 to 7, Q or mouse wheel'),('Run','Shift'),('Map','Tab or G'),('Gamepad','Sticks, RT fire, A use, Y weapon')],
 ['Open the map often. It is the fastest way to spot a door you missed.','Shoot explosive barrels when demons stand next to them.','Sidestep while you shoot instead of backing away.','Walls that look slightly different may be secrets. Try the use key on them.']),
'jungle-gunship':('Helicopter Shooting Game','Play Jungle Gunship free in your browser: an isometric helicopter shooter with three missions. No download.',
 ['Jungle Gunship puts you in an attack helicopter above a 3D jungle, seen from the classic isometric angle.','There are three missions: destroy the SAM sites, rescue missing troops under fire, then storm a fortress and its boss tank. Watch your fuel and armour the whole way. Suggested for ages 13 and up.'],
 [('Fly','WASD or arrow keys'),('Guns','Aim by themselves. Hold Space to keep firing'),('Homing missile','M or Shift'),('On a phone','Drag to fly, buttons to fire')],
 ['Go back to the H pad when fuel runs low. You refuel and repair there.','Save missiles for SAM sites and let the guns handle everything else.','Never hover in one place. Circle your target.','Pick up the crates you pass. They are often what gets you home.']),
'apex-rally':('Free 3D Rally Racing Game','Play Apex Rally free in your browser: 3D rally racing on three tracks with drifting and nitro. Keyboard, gamepad or touch. No download.',
 ['Apex Rally is a quick, colourful 3D racer. Choose a track, a car colour and how good your five rivals are, and you are racing in seconds.','The three tracks are Sunset Coast, Dust Canyon and Neon Nights. The weather can change, and crashes get their own replay.'],
 [('Drive','WASD or arrow keys'),('Drift','Space'),('Nitro','Shift'),('Camera / reset','C / R'),('Gamepad','Stick steers, A gas, B brake, X nitro, RB drift'),('On a phone','On-screen steering, Nitro, Drift and Brake')],
 ['Drift into tight corners and straighten up before the exit.','Use nitro on straights. In a corner it just pushes you wide.','Watch the car integrity bar. Bumping rivals costs you too.','Learn a track over three laps against easier rivals first.']),
}
idx=open('index.html',encoding='utf8').read()
G={}
for m in re.finditer(r'<article\b[^>]*\bcard\b.*?</article>',idx,re.S):
    a=m.group(0);g=re.search(r'data-game="([^"]+)\.html"',a)
    if not g: continue
    p=lambda r:(lambda x:' '.join(html.unescape(re.sub(r'<[^>]+>',' ',x.group(1))).split()) if x else '')(re.search(r,a,re.S))
    h=re.sub(r'<span\b.*?</span>','',re.search(r'<h3[^>]*>(.*?)</h3>',a,re.S).group(1),flags=re.S)
    G.setdefault(g.group(1),dict(t=' '.join(html.unescape(re.sub(r'<[^>]+>',' ',h)).split()),c=set(p(r'data-categories="([^"]*)"').split())-{'touch','mobile','keyboard','tv','premium','epic3d'},all=set(p(r'data-categories="([^"]*)"').split()),new='data-new' in a.split('>')[0],d=p(r'<p[^>]*>(.*?)</p>'),v='data-violent' in a.split('>')[0]))
names={}
for k in G:
    if os.path.exists(f'play/{k}.html'):
        m=re.search(r'<h1[^>]*>(.*?)</h1>',open(f'play/{k}.html',encoding='utf8').read(),re.S);names[k]=html.unescape(m.group(1)) if m else G[k]['t']
    else: names[k]=G[k]['t']
CSS='<style id="rwx">main img{height:auto}main h2{color:#7df3ff;font-size:20px;margin:34px 0 8px}main table{width:100%;border-collapse:collapse;font-size:15px}main td{padding:9px 8px;border-bottom:1px solid #1d2550;vertical-align:top}main td:first-child{color:#ffe85c;width:40%}main li{margin:7px 0}.shots{display:grid;gap:12px;grid-template-columns:1fr 1fr}.more{display:grid;gap:14px;grid-template-columns:repeat(3,1fr)}.more a{text-decoration:none;font-size:14px;line-height:1.3}.more img{margin-bottom:6px;aspect-ratio:16/10;object-fit:cover}@media(max-width:560px){.more{grid-template-columns:1fr 1fr}.shots{grid-template-columns:1fr}}</style>'
def similar(k):
    me=G[k]
    # specific genres count far more than the catch-all ones
    W=lambda c:sum(.25 if t in('arcade','action','survival') else 1 for t in c)
    big=lambda x:x in TOP or 'epic3d' in G[x]['all']
    r=sorted((x for x in G if x!=k and (me['v'] or not G[x]['v']) and os.path.exists(f'play/{x}.html')),key=lambda x:(-W(me['c']&G[x]['c'])/max(.25,W(me['c']|G[x]['c'])) - (.2 if big(x)==big(k) else 0) - (.08 if x in TOP else 0),x))
    return r[:6]
def block(k):
    o=''
    if k in TOP:
        n=E(names[k]);_,_,intro,ctl,tips=TOP[k]
        o+=''.join(f'<p>{E(p)}</p>' for p in intro)
        sh=[i for i in (1,2) if os.path.exists(f'assets/shots/{k}-{i}.webp')]
        if sh:o+=f'<h2>{n} screenshots</h2><div class="shots">'+''.join(f'<img src="../assets/shots/{k}-{i}.webp" width="1000" height="625" loading="lazy" alt="{n} gameplay, picture {i}">' for i in sh)+'</div>'
        o+=f'<h2>How to play: controls</h2><table>'+''.join(f'<tr><td>{E(a)}</td><td>{E(b)}</td></tr>' for a,b in ctl)+'</table>'
        o+=f'<h2>Tips for {n}</h2><ul>'+''.join(f'<li>{E(t)}</li>' for t in tips)+'</ul>'
    o+='<h2>More games like this</h2><div class="more">'+''.join(f'<a href="{x}.html"><img src="../assets/thumbs-w/{x}.webp" width="400" height="250" loading="lazy" alt="">{E(names[x])}</a>' for x in similar(k))+'</div>'
    return '<!--rwx-->'+o+'<!--/rwx-->'
tpl=open('play/crownstone.html',encoding='utf8').read()
n=0
for k in G:
    f=f'play/{k}.html'
    if not os.path.exists(f):
        s=re.sub(r'<!--rwx-->.*?<!--/rwx-->','',tpl,flags=re.S);s=s.replace('play=crownstone.html',f'play={k}.html').replace('crownstone',k).replace('Crownstone',E(names[k]))
        d=G[k]['d'];short=d if len(d)<150 else d[:147].rsplit(' ',1)[0]+'…'
        s=re.sub(r'(<meta name="description" content=")[^"]*',lambda m:m.group(1)+E(short),s);s=re.sub(r'(<meta property="og:description" content=")[^"]*',lambda m:m.group(1)+E(short),s)
        s=re.sub(r'<script type="application/ld\+json">.*?</script>',lambda m:'<script type="application/ld+json">'+json.dumps({"@context":"https://schema.org","@type":"VideoGame","name":names[k],"description":d,"url":f"https://retroworld.eu.cc/play/{k}.html","image":f"https://retroworld.eu.cc/assets/thumbs/{k}.jpg","gamePlatform":"Web browser","applicationCategory":"Game","offers":{"@type":"Offer","price":"0","priceCurrency":"USD"}})+'</script>',s,flags=re.S)
        s=re.sub(r'<div class="tg">.*?</div><p>.*?</p>',lambda m:f'<p>{E(d)}</p>',s,count=1,flags=re.S);print('new page',k)
    else: s=open(f,encoding='utf8').read()
    if '</main>' not in s: print('skip',k);continue
    s=re.sub(r'<!--rwx-->.*?<!--/rwx-->','',s,flags=re.S);s=re.sub(r'<style id="rwx">.*?</style>','',s,flags=re.S)
    s=s.replace('</head>',CSS+'</head>',1)
    gen=re.search(r'<p>[^<]* is one of \d+ free retro games',s)
    if k in TOP and gen: s=s[:gen.start()]+block(k)+s[gen.start():]
    else: s=s.replace('</main>',block(k)+'</main>',1)
    if 'rw-live.js' not in s: s=s.replace('</body>','<script src="../assets/rw-live.js?v=2" defer></script></body>',1)
    if k in TOP:
        t,d=TOP[k][:2]
        s=re.sub(r'<title>.*?</title>',lambda m:f'<title>{E(names[k])}: {E(t)} | Retro World</title>',s,flags=re.S)
        s=re.sub(r'(<meta name="description" content=")[^"]*',lambda m:m.group(1)+E(d),s)
    open(f,'w',encoding='utf8').write(s);n+=1
    u=f'https://retroworld.eu.cc/play/{k}.html';x=open('sitemap.xml',encoding='utf8').read()
    if u not in x and 'noindex' not in s: open('sitemap.xml','w',encoding='utf8').write(x.replace('</urlset>',f'<url><loc>{u}</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>\n</urlset>'));print('sitemap +',k)
print(n,'pages')
