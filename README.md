# Criterion

A small, independent study app for adult psychopathology. Practice clinical thresholds, distinguishing features, and fictional cases. The starter deck spans mood, anxiety, OCD and trauma, psychosis, eating, and neurodevelopmental disorders. It uses original prompts and summaries, not DSM-5-TR text. Verify precise wording, exclusions, specifiers and updates in the official manual. Not a diagnostic tool; don't enter patient details.

## Download and run locally

1. Choose **Code > Download ZIP** on GitHub and extract the entire folder.
2. Open **`app/index.html`** in your desktop browser. You can disconnect from the internet before opening it. No installation, Python, ChatGPT account, or API key is required.
3. Choose **Start practice**, recall an answer, then select **Reveal answer** and rate your recall. **Due + new** schedules another review. **Mixed quiz**, **Cases only**, and **Retry missed cards** let you practice without changing due dates. Use **Browse** to look up a topic.

Review progress stays in this browser on this device. Keep the extracted folder in the same location between sessions. Some browsers restrict storage for local files. If you see a storage warning, use the local server option below. Typed answers are temporary. External reference links require internet access.

## Run from source

With Python 3.10 or later, run these commands in the extracted project folder. No additional packages are required. On macOS or Linux, use `python3` if needed.

```sh
python study.py build --out app
python -m http.server 8000 --bind 127.0.0.1 --directory app
```

Open `http://127.0.0.1:8000` on the same computer. Use the same browser and address each time to keep your progress. Press Ctrl+C in the terminal to stop the server.

For a five-card terminal session and the test suite, respectively, run

```sh
python study.py quiz --group Mood --size 5
python -m unittest discover -s tests -v
```

Terminal ratings are stored in `~/.criterion-study/progress.json`. The browser and terminal keep separate progress records.

## Edit the deck

Edit `data/cards.tsv` and add references to `data/sources.json`. Keep card IDs stable when revising wording so existing reviews still match. Rebuild with `python study.py build --out app` after changing the deck or web interface.

## Phone access

[Download Criterion as a ZIP](https://github.com/sestoeckl/Criterion/archive/refs/heads/main.zip) on your phone. The `app/index.html` file contains the quiz and all 43 cards. Once downloaded, you can study offline without a computer or a ChatGPT account.

### iPhone

1. Install [Sitecase from the App Store](https://apps.apple.com/us/app/html-viewer-sitecase/id6762896369).
2. In **Files**, open **Downloads** and tap the Criterion ZIP to extract it.
3. Open the extracted folder, then **app**. Touch and hold **index.html**, tap **Share**, and choose **Sitecase**. If Sitecase is missing from the share sheet, open Sitecase and import the same file from **Files**.

### Android

1. In **Files** or **My Files**, open **Downloads** and extract the Criterion ZIP.
2. Open the extracted folder, then **app**, and tap **index.html**. Choose **Chrome** if prompted.
3. If the file opens as text, touch and hold **index.html** and choose **Open with → Chrome**, if available.

To check whether your phone saves progress, start a **Due + new** round, reveal an answer, and rate the card. Reopen the same file in the same app and check **Cards practiced**.

### Use your computer over Wi-Fi

On the same trusted Wi-Fi network, you can serve the downloaded app from your computer using `python -m http.server 8000 --bind 0.0.0.0 --directory app`. Open `http://<computer-LAN-IP>:8000` in your phone's browser. Other devices on the network can also reach the app while the server runs. Stop it with Ctrl+C when finished.

## How the study flow works

Retrieval before feedback, spaced review, and a mixed practice option are based on [retrieval practice research](https://doi.org/10.1111/j.1467-9280.2006.01693.x) and [distributed practice research](https://doi.org/10.1037/0033-2909.132.3.354). The specific schedule here is only a heuristic: Again → ten minutes; Hard → one day and a step back; Got it → 1, 3, 7, 14, 30 or 60 days according to current step. Start a later round when a short-delay card is due. Nothing is graded by an AI or by brittle exact wording.

Python validates and assembles the deck and runs the terminal quiz. The mobile page uses a small JavaScript port for local persistence and scheduling, with parity tests against the Python engine. All cited criteria references are linked inside the app and listed in `data/sources.json`.

Original app code and study materials are available under the MIT license. DSM-5-TR and third-party reference content remain with their respective rights holders.
