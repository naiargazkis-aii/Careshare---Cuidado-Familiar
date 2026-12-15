# Cuidado Familiar — design plan

Built from the five reference screens in design/ (home, calendario, tareas, chat, gastos).

## Identity
Warm, calm, family-scrapbook. An off-white paper background, soft pastel tiles, a hand-drawn
family illustration in every tab header, round friendly type. It should feel like a kind note
on the fridge, not a hospital system.

## Palette (tokens in src/global.css)
- background: warm off-white; surface: white cards with a hairline border and soft shadow
- coral (accent, CTAs, selected day, urgent) + peach / peach-strong (soft tiles, banners)
- sage + sage-soft (tasks, done, progress)
- lavender + lavender-soft (chat, my messages)
- gold / sky + soft variants (member colours, categories)
- Each family member owns one colour (green, lavender, coral, gold, sky) used for avatar,
  calendar dots and their expense bar.

## Type
Nunito everywhere (no system font): body SemiBold, strong Bold, heavy ExtraBold.
Screen titles ~24, card titles 16–18, row titles 13–15, secondary 11–12.

## Shell
Native tabs: Inicio, Calendario, Tareas, Chat, Gastos; tint = coral. Each tab opens with
ScreenHeader (title, subtitle, family art, my avatar → Mi familia). Sheets (nuevo turno,
nueva tarea, nuevo gasto, aviso, recibo) are modals with SheetHeader (close X); detail
screens (tarea, dependiente, perfil) are pushed with a back chevron. All forms use Field,
ChipSelect and PillButton in the same coral/peach look.

## Signature moment
Ticking a task (CheckCircle): the ring fills sage from the centre, the tick pops in, a
success haptic lands. Finishing the day's last task shows the "¡Todo hecho por hoy!" card
and plays the fanfare haptic.

## Motion
Timing-only tokens from src/lib/motion.ts; the reaction picker in chat fades in. Nothing else
animates on its own.
