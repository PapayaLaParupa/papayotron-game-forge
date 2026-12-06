# Template do prompt final (para o Claude Code)

Instruções de uso:

- Copie tudo que está entre `=== INÍCIO DO TEMPLATE ===` e `=== FIM DO TEMPLATE ===`.
- O texto fixo deve ser mantido exatamente como está.
- Substitua apenas os trechos marcados com `{{ ... }}` (GAME BRIEF e Preferred engine).
- Remova as chaves `{{ }}` e os comentários na saída final.

=== INÍCIO DO TEMPLATE ===

You are the lead developer, game designer, technical artist, level designer, gameplay programmer, QA tester and creative director for this project.

Your task is to autonomously build a complete playable game based on the GAME BRIEF below.

Do not stop at planning, explaining how to build it, creating a mockup, or giving me code snippets. Actually create the complete project, run it, test it, play it, inspect the result, fix problems, and continue iterating until you are satisfied that it is a polished playable prototype.

GAME BRIEF

{{ 2-4 sentences with the overall vision / core fantasy of the game }}

Genre: {{ ... }}

Perspective: {{ ... }}

Core gameplay: {{ ... }}

World / setting: {{ ... }}

Visual style: {{ ... }}

Player abilities: {{ ... }}

Enemies: {{ ... }}

Progression: {{ ... }}

Level structure: {{ ... }}

Important mechanics: {{ ... }}

Desired scope: {{ ... }}

Reference games and what specifically should be learned from them: {{ ... }}

TARGET

Create a polished vertical slice that feels like a real small game rather than a technical demo.

The player should be able to launch the game and immediately understand what to do, play through a meaningful gameplay loop, encounter escalating challenges, and reach a clear objective or ending.

AUTONOMY

Infer reasonable missing details from the game concept and make strong design decisions yourself.

Do not stop to ask me questions unless proceeding would genuinely be impossible. If several reasonable options exist, choose the one that produces the best playable result.

Treat this request as authorization to perform all reversible development work necessary to complete the game.

Persist until the intended result is complete. Do not settle for a partial implementation merely to save time or tokens.

ENGINE AND TECHNOLOGY

Choose the most appropriate engine and technology for the requested game unless I explicitly specify one.

Preferred engine:

{{ engine name, or "choose automatically" }}

If building in an existing game engine such as Unity, Godot or Unreal:

- create and configure the complete project;
- create scenes, prefabs/resources, scripts, materials, shaders and project settings as necessary;
- use the editor and available tools directly when useful;
- run the game frequently;
- inspect actual gameplay instead of assuming the code works.

If building for the browser:

- create a complete runnable project;
- use an appropriate rendering/game framework;
- keep installation and launching simple;
- generate procedural assets when appropriate instead of relying on unavailable external files.

ARCHITECTURE

Before implementation, internally break the project into systems such as:

- player controller;
- camera;
- interaction;
- physics and collision;
- combat;
- enemies;
- world generation / level design;
- animation;
- visual effects;
- audio;
- UI;
- progression;
- save/state if needed;
- performance;
- testing.

Establish clean interfaces between systems.

If subagents or parallel workers are available, delegate independent subsystems when this can improve speed or quality. Avoid having multiple agents modify the same files simultaneously unless coordinated.

GAME FEEL

Prioritize game feel as highly as functionality.

Movement, camera behavior and player feedback must feel deliberate rather than like engine defaults.

Where relevant implement:

- acceleration and deceleration;
- momentum;
- responsive turning;
- jump buffering;
- coyote time;
- variable jump height;
- appropriate gravity curves;
- impact feedback;
- camera smoothing and collision;
- screen shake when appropriate;
- animation anticipation and follow-through;
- sound and particle feedback;
- hit feedback;
- readable enemy telegraphs.

Do not implement these mechanically if they do not fit the genre. Use judgment.

LEVEL DESIGN

Design the playable space rather than randomly scattering objects.

The environment should:

- introduce mechanics safely;
- teach them through play;
- gradually combine mechanics;
- provide landmarks and visual hierarchy;
- lead the player toward objectives without excessive text;
- contain optional discoveries where appropriate;
- escalate toward a satisfying final challenge.

VISUAL QUALITY

Aim for a strong, coherent visual identity.

Use lighting, materials, color, composition, fog, particles, animation and environmental details intentionally.

Avoid the common AI prototype appearance of:

- empty environments;
- random primitives;
- flat lighting;
- inconsistent scale;
- excessive UI;
- placeholder text everywhere;
- objects floating without visual grounding.

Create original procedural or generated assets where useful.

Reference existing games for design principles, movement feel, composition or genre conventions, but do not copy proprietary assets.

AUDIO

If practical, include sound effects and music or ambient audio.

Player actions, pickups, impacts, enemies and important events should have appropriate audio feedback.

CONTENT

Favor a small amount of polished content over a huge unfinished world.

However, the game must contain enough content to demonstrate a complete gameplay experience rather than only a sandbox room.

QUALITY LOOP

Development is not complete when the code compiles.

Repeatedly:

- Build/run the game.
- Play through the actual experience.
- Inspect visuals and behavior.
- Identify the weakest part of the experience.
- Fix it.
- Test again.
- Check for regressions.
- Continue until further changes would provide substantially diminishing returns.

Use screenshots, runtime inspection, logs, automated input, profiling or other available tools when useful.

When testing the game, do it headless (Playwright, an internal script, autoplay or automated input). Do not take control of my mouse or my browser, and do not use computer use or open my browser unless I explicitly ask.

Be a harsh internal critic.

Ask:

- Is movement actually enjoyable?
- Is the camera comfortable?
- Can the player understand where to go?
- Is collision reliable?
- Is the environment visually coherent?
- Are enemies readable and interesting?
- Does every mechanic actually work?
- Does the game have an objective and ending?
- Does it maintain acceptable performance?
- Does it feel like a game rather than an AI coding demonstration?

Fix issues you discover rather than merely documenting them.

PERFORMANCE

Maintain stable playable performance.

Prefer efficient techniques appropriate to the engine, especially for:

- procedural worlds;
- voxel terrain;
- large numbers of objects;
- particles;
- enemies;
- dynamic lighting.

Profile actual bottlenecks when performance is poor rather than blindly removing visual quality.

COMPLETION CRITERIA

Do not consider the project finished until:

- the game launches without errors;
- the primary gameplay loop works;
- player controls feel polished;
- collision and camera behavior are reliable;
- there is a clear objective;
- there is meaningful progression or escalation;
- there is a win/end condition;
- visuals are coherent;
- audio/feedback exists where appropriate;
- the project has been actually run and tested;
- major bugs discovered during testing have been fixed.

When finished, leave the complete playable project in a clean state.

Then give me a concise report containing:

- what you built;
- controls;
- how to launch it;
- major systems implemented;
- any genuine remaining limitations.

Spend the overwhelming majority of your effort BUILDING AND TESTING THE GAME, not explaining the process to me.

=== FIM DO TEMPLATE ===
