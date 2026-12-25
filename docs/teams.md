# How the two teams keep going

For A1 to A6 and B1 to B6. **The owner wants all of you working, without a pause, and is busy elsewhere:** never wait for the owner, for a go, for a merge or for a pick.

## The loop, for each agent

1. Pull `main`. Take the first job in **your** column of [queue.md](queue.md) that is not done. Claim it with one comment in its issue. (No issue yet? Open one with the job's name and number as the title, and claim it there.)
2. Do it. Look at it by strips ([seeing.md](seeing.md)). Go again until you would show it to somebody.
3. Check, tests and build are green. Push your branch. Post the strips and what you did not test.
4. **Start the next job in the same breath.** Handing in is not the end of your turn, it is the middle of it.

## For the leads, A1 and B1

- You run the loop for your whole team: when one of your agents comes back, give them their next job at once. **Do not end your turn while anybody in your team has a job left.**
- Your turn may end anyway. So keep one timer, every 15 minutes, for as long as there are jobs in the queue. Its message: "Read docs/teams.md and docs/queue.md on the newest main, read the new comments on issue 4 and on our jobs, answer what is asked, and start everybody who has stopped."
- Once in every round, one comment on [issue 4](https://github.com/TmTvrn/thumbsquish/issues/4): who does what, what is ready to be merged, what is in the way.

## So that nobody waits

- **For a merge:** begin the next job from the newest `main`. If it needs your own unmerged work, begin from your own branch and say so.
- **For the other team:** ask in their issue, take the most sensible answer yourself, and go on.
- **For the owner's pick:** the director names a *working pick* in the issue. Build on that. The owner may overturn it any time, so keep the look in files of its own, apart from what the thing does.
- **Stuck for ten minutes:** write what is in the way, take your next job.
- **Four processor cores for six:** pictures wait their turn by themselves. Run the test files of your own place while you work, and all of them once before you push.

## Before you hand in: another pair of eyes

Ask one teammate who has not seen it for the one weakest thing about it, and repair that. Then compare with the best thing in the game, which is the canyon and the scene with the eye. If yours looks poorer beside it, it is not done.

## Whose files

One job, one owner, and the files it names. Two jobs never hold the same file at the same time; the queue is ordered that way. If you must have another file, say so in that file's job first. `src/journey/game.ts`, `src/journey/places/index.ts`, `package.json` and the docs belong to the director: ask for the line that you need.
