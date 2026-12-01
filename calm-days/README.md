# Calm Days

A daily log of calm days and temper tantrums for Dad, Julien and Lucas. It shows how often each person has tantrums, what sets them off and what helps, and whether Dad's tantrums and the boys' go up and down together.

- **Log:** a card for each person for the day. Tap **None today** for a calm day, or **+ Tantrum** to add one with the time, how big it was (Small / Medium / Big), how long it lasted, what set it off, what helped and notes. Tap a saved tantrum to change or delete it. **Good day: none for anyone** logs a calm day for everyone in one tap. The ‹ › arrows and the last-7-days strip let you fill in a day you missed.
- **Days nobody logged stay blank** and are left out of every percentage, so a forgotten day never counts as a calm one. Logging the calm days is what makes the comparisons work.
- **Patterns** (last 30 days, 90 days or all time):
  - For each person: number of tantrums, share of calm days, tantrums per week, average size, current calm streak.
  - **Tantrums per week**, a line for each person (tap the chart for a week's numbers, or show it as a table).
  - **When Dad has a tantrum, do the kids?** For each boy: the share of days he had a tantrum when Dad had one vs. when Dad was calm, the same day and the next day. Then week by week (the correlation between Dad's weekly count and the boys'), and who tends to go first on days when both did, including how many of Dad's tantrums were followed by a boy's within 2 hours. These show what happens together, not what causes what.
  - **Time of day** and **day of the week** grids, **top triggers** and **what helped** for each person, and all the **notes**, newest first.
- **Calendar:** a month at a glance with a mark per person per day. Tap a day to open it.
- **Settings:** names, **Family sync** (same as the other apps, see [../FAMILY-SYNC.md](../FAMILY-SYNC.md)), backup, restore, erase, and **Download as spreadsheet (CSV)** with one row per tantrum or calm day, for a therapist or pediatrician.

Triggers, "what helped" choices and the size descriptions are at the top of `app.js` (`TRIGGERS`, `HELPED`, `LEVELS`). A trigger typed in with *Something else…* is saved and shows up as a choice next time.

Open `https://<your-username>.github.io/<repo>/calm-days/` on each phone and **Add to Home Screen**. If you change any files after it's installed, bump `CACHE` in `sw.js`.
