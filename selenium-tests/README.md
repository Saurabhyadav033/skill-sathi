# Run Selenium TestNG tests with F5

1. In VS Code, open this `selenium-tests` folder as the workspace folder.
2. Press **F5**.
3. If prompted, select **Run Selenium TestNG (visible Chrome)**.

The runner starts the Skill Sathi web app if it is not already running, then runs the full TestNG suite in a visible Chrome window. Gradle output appears in the VS Code terminal. The local web app stays available after the tests finish.

The suite covers dashboard loading, job creation and required-field validation, worker applications and profile validation, admin worker approval/category filtering, application search/status filters, accept/reject actions, rejection notes, and job removal from the worker view. It tests the in-memory demo preview only—not Firebase-backed flows or the Android app.

Requirements: Windows PowerShell, Node.js dependencies installed in `web/`, a JDK supported by the Android Gradle wrapper, and Google Chrome.
