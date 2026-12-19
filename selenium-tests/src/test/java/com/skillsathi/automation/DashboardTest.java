package com.skillsathi.automation;

import java.time.Duration;
import java.util.List;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.chrome.ChromeDriver;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;
import org.testng.annotations.AfterMethod;
import org.testng.annotations.BeforeMethod;
import org.testng.annotations.Test;

import static org.testng.Assert.assertEquals;
import static org.testng.Assert.assertFalse;
import static org.testng.Assert.assertTrue;

public class DashboardTest {
    private static final String BASE_URL = System.getProperty("baseUrl", "http://127.0.0.1:5173");
    private static final Duration WAIT_TIMEOUT = Duration.ofSeconds(10);
    private static final int DEMO_PAUSE_SECONDS = Integer.getInteger("demoPauseSeconds", 0);

    private WebDriver driver;
    private WebDriverWait wait;

    @BeforeMethod
    public void openDashboard() {
        ChromeOptions options = new ChromeOptions();
        options.addArguments("--no-sandbox", "--disable-dev-shm-usage", "--window-size=1440,1000");
        if (Boolean.parseBoolean(System.getProperty("headless", "true"))) {
            options.addArguments("--headless=new");
        }
        driver = new ChromeDriver(options);
        wait = new WebDriverWait(driver, WAIT_TIMEOUT);
        driver.get(BASE_URL);
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector(".dashboard")));
    }

    @AfterMethod(alwaysRun = true)
    public void closeBrowser() {
        if (driver != null) {
            driver.quit();
        }
    }

    @Test
    public void loadsDemoDashboardAndInitialJobs() throws InterruptedException {
        assertTrue(driver.findElement(By.className("demo-badge")).isDisplayed());
        assertEquals(driver.findElements(By.cssSelector(".stat-card")).size(), 4);
        pauseForDemo();

        clickTab("Jobs");
        pauseForDemo();
        assertEquals(driver.findElements(By.cssSelector(".job-row")).size(), 3);
        assertTrue(driver.getPageSource().contains("Fan and wiring repair"));
    }

    @Test
    public void adminCanPostAndRemoveAJob() throws InterruptedException {
        clickTab("Jobs");
        pauseForDemo();
        String title = "Selenium Test Job";
        driver.findElement(By.xpath("//label[normalize-space()='Title']/input")).sendKeys(title);
        driver.findElement(By.xpath("//label[starts-with(normalize-space(), 'Pay')]/input")).sendKeys("1500");
        driver.findElement(By.xpath("//button[normalize-space()='Post job']")).click();

        By job = By.xpath("//article[contains(@class, 'job-row')][.//strong[normalize-space()='"
                + title + "']]");
        wait.until(ExpectedConditions.visibilityOfElementLocated(job));
        pauseForDemo();
        driver.findElement(By.xpath("//article[contains(@class, 'job-row')][.//strong[normalize-space()='"
                + title + "']]//button[normalize-space()='Remove']")).click();
        wait.until(ExpectedConditions.invisibilityOfElementLocated(job));
        assertTrue(driver.findElements(job).isEmpty());
    }

    @Test
    public void workerCanApplyForAJobOnlyOnce() throws InterruptedException {
        driver.findElement(By.xpath("//button[normalize-space()='Worker view']")).click();
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector(".worker-job-row")));
        pauseForDemo();
        List<WebElement> jobs = driver.findElements(By.cssSelector(".worker-job-row"));
        assertFalse(jobs.isEmpty(), "Worker view should show available jobs");

        WebElement availableJob = jobs.stream()
                .filter(job -> job.findElement(By.tagName("button")).isEnabled())
                .findFirst()
                .orElseThrow(() -> new AssertionError("Worker should have an unapplied job available"));
        String title = availableJob.findElement(By.cssSelector(".row-primary strong")).getText();
        WebElement applyButton = availableJob.findElement(By.tagName("button"));
        assertEquals(applyButton.getText(), "Apply");
        applyButton.click();
        wait.until(ExpectedConditions.textToBePresentInElement(applyButton, "Applied"));
        assertFalse(applyButton.isEnabled(), "An applied job should not be applicable twice");
        pauseForDemo();

        clickTab("My applications");
        pauseForDemo();
        By application = By.xpath("//article[.//strong[normalize-space()='" + title + "']]");
        wait.until(ExpectedConditions.visibilityOfElementLocated(application));
        assertTrue(driver.findElement(application).isDisplayed());
    }

    @Test
    public void workerCanSaveProfileAndSeeUpdatedName() {
        openWorkerTab("My profile");
        String updatedName = "Selenium Worker";
        driver.findElement(By.xpath("//label[normalize-space()='Name']/input")).clear();
        driver.findElement(By.xpath("//label[normalize-space()='Name']/input")).sendKeys(updatedName);
        driver.findElement(By.xpath("//label[normalize-space()='City']/input")).clear();
        driver.findElement(By.xpath("//label[normalize-space()='City']/input")).sendKeys("Mumbai");
        driver.findElement(By.xpath("//label[normalize-space()='Years of experience']/input")).clear();
        driver.findElement(By.xpath("//label[normalize-space()='Years of experience']/input")).sendKeys("7");
        driver.findElement(By.xpath("//button[normalize-space()='Save profile']")).click();

        assertTrue(wait.until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector(".profile-saved"))).isDisplayed());
        assertEquals(driver.findElement(By.className("dashboard-user-name")).getText(), updatedName);
    }

    @Test
    public void workerProfileRequiresNameAndCity() {
        openWorkerTab("My profile");
        WebElement name = driver.findElement(By.xpath("//label[normalize-space()='Name']/input"));
        WebElement city = driver.findElement(By.xpath("//label[normalize-space()='City']/input"));
        name.clear();
        city.clear();
        driver.findElement(By.xpath("//button[normalize-space()='Save profile']")).click();

        assertTrue(name.getDomAttribute("required") != null);
        assertTrue(city.getDomAttribute("required") != null);
        assertTrue(driver.findElements(By.cssSelector(".profile-saved")).isEmpty(),
                "A profile missing required fields must not be saved");
    }

    @Test
    public void adminCanApproveAndRejectPendingWorkers() {
        clickTab("Workers");
        By sunita = workerRow("Sunita Yadav");
        driver.findElement(sunita).findElement(By.xpath(".//button[normalize-space()='Approve']")).click();
        wait.until(ExpectedConditions.textToBe(workerStatus("Sunita Yadav"), "approved"));

        By imran = workerRow("Imran Shaikh");
        driver.findElement(imran).findElement(By.xpath(".//button[normalize-space()='Reject']")).click();
        wait.until(ExpectedConditions.textToBe(workerStatus("Imran Shaikh"), "rejected"));
        assertTrue(driver.findElement(imran).findElements(By.xpath(".//button[normalize-space()='Reject']")).isEmpty());
    }

    @Test
    public void adminCanFilterWorkersBySkillCategory() {
        clickTab("Workers");
        driver.findElement(By.xpath(
                "//div[@role='group' and @aria-label='Filter workers by skill category']"
                        + "//button[starts-with(normalize-space(), 'Construction')]")).click();

        List<WebElement> workers = wait.until(ExpectedConditions.numberOfElementsToBe(
                By.cssSelector(".worker-admin-row"), 2));
        assertTrue(workers.stream().anyMatch(worker -> worker.getText().contains("Sunita Yadav")));
        assertTrue(workers.stream().anyMatch(worker -> worker.getText().contains("Dinesh More")));
        assertFalse(workers.stream().anyMatch(worker -> worker.getText().contains("Ramesh Patil")));
    }

    @Test
    public void adminCanSearchFilterAndFindNoMatchingApplications() {
        clickTab("Applications");
        WebElement search = driver.findElement(By.cssSelector("input[placeholder='Search worker or job name']"));
        search.sendKeys("Imran");
        wait.until(ExpectedConditions.numberOfElementsToBe(By.cssSelector(".application-row"), 1));
        assertTrue(driver.findElement(By.cssSelector(".application-row")).getText().contains("Bathroom pipe leak"));

        driver.navigate().refresh();
        wait.until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector(".dashboard")));
        clickTab("Applications");
        By pendingFilter = By.xpath(
                "//div[@role='group' and @aria-label='Filter applications by status']"
                        + "//button[normalize-space()='Pending']");
        driver.findElement(pendingFilter).click();
        wait.until(ExpectedConditions.attributeToBe(pendingFilter, "aria-pressed", "true"));
        wait.until(ExpectedConditions.numberOfElementsToBe(By.cssSelector(".application-row"), 1));
        assertTrue(driver.findElement(By.cssSelector(".application-row")).getText().contains("Fan and wiring repair"));

        driver.findElement(By.cssSelector("input[placeholder='Search worker or job name']"))
                .sendKeys("No matching worker");
        wait.until(ExpectedConditions.textToBePresentInElementLocated(
                By.cssSelector(".empty-state"), "No applications match your search and filters."));
        assertEquals(driver.findElement(By.cssSelector(".application-result-count")).getText(), "0 applications");
    }

    @Test
    public void adminCanAcceptPendingApplication() {
        clickTab("Applications");
        driver.findElement(applicationRow("Fan and wiring repair"))
                .findElement(By.xpath(".//button[normalize-space()='Accept']")).click();

        wait.until(ExpectedConditions.textToBe(applicationStatus("Fan and wiring repair"), "accepted"));
        assertTrue(driver.findElement(applicationRow("Fan and wiring repair"))
                .findElements(By.xpath(".//button[normalize-space()='Accept']")).isEmpty());
    }

    @Test
    public void adminCanRejectApplicationAndSaveNote() {
        clickTab("Applications");
        driver.findElement(applicationRow("Fan and wiring repair"))
                .findElement(By.xpath(".//button[normalize-space()='Reject']")).click();

        WebElement note = wait.until(ExpectedConditions.visibilityOfElementLocated(
                By.xpath(applicationRowXPath("Fan and wiring repair") + "//textarea")));
        note.sendKeys("Schedule a different day");
        assertEquals(note.getDomProperty("value"), "Schedule a different day");

        driver.findElement(By.xpath(
                "//div[@role='group' and @aria-label='Filter applications by status']"
                        + "//button[normalize-space()='Rejected']")).click();
        WebElement rejectedApplication = wait.until(ExpectedConditions.visibilityOfElementLocated(
                applicationRow("Fan and wiring repair")));
        assertTrue(rejectedApplication.getText().contains("rejected"));
        assertEquals(rejectedApplication.findElement(By.tagName("textarea")).getDomProperty("value"),
                "Schedule a different day");
    }

    @Test
    public void jobRequiredFieldsPreventPosting() {
        clickTab("Jobs");
        driver.findElement(By.xpath("//button[normalize-space()='Post job']")).click();

        assertEquals(driver.findElements(By.cssSelector(".job-row")).size(), 3);
        assertEquals(driver.findElements(By.cssSelector(".job-form input:invalid")).size(), 2);
    }

    @Test
    public void removingJobAlsoRemovesItFromWorkerJobs() {
        clickTab("Jobs");
        driver.findElement(jobRow("Wardrobe fitting"))
                .findElement(By.xpath(".//button[normalize-space()='Remove']")).click();
        wait.until(ExpectedConditions.numberOfElementsToBe(By.cssSelector(".job-row"), 2));

        driver.findElement(By.xpath("//button[normalize-space()='Worker view']")).click();
        wait.until(ExpectedConditions.numberOfElementsToBe(By.cssSelector(".worker-job-row"), 2));
        assertTrue(driver.findElements(By.xpath(
                "//article[contains(@class, 'worker-job-row')]"
                        + "[.//strong[normalize-space()='Wardrobe fitting']]")).isEmpty());
    }

    private void openWorkerTab(String tabName) {
        driver.findElement(By.xpath("//button[normalize-space()='Worker view']")).click();
        clickTab(tabName);
    }

    private void pauseForDemo() throws InterruptedException {
        if (DEMO_PAUSE_SECONDS > 0) {
            Thread.sleep(Duration.ofSeconds(DEMO_PAUSE_SECONDS).toMillis());
        }
    }

    private By workerRow(String name) {
        return By.xpath(workerRowXPath(name));
    }

    private By workerStatus(String name) {
        return By.xpath(workerRowXPath(name) + "//span[contains(@class, 'status-pill')]");
    }

    private By applicationRow(String jobTitle) {
        return By.xpath(applicationRowXPath(jobTitle));
    }

    private By applicationStatus(String jobTitle) {
        return By.xpath(applicationRowXPath(jobTitle) + "//span[contains(@class, 'status-pill')]");
    }

    private String workerRowXPath(String name) {
        return "//article[contains(@class, 'worker-admin-row')][.//strong[normalize-space()='"
                + name + "']]";
    }

    private String applicationRowXPath(String jobTitle) {
        return "//article[contains(@class, 'application-row')][.//strong[contains(normalize-space(), '"
                + jobTitle + "')]]";
    }

    private By jobRow(String title) {
        return By.xpath("//article[contains(@class, 'job-row')][.//strong[normalize-space()='"
                + title + "']]");
    }

    private void clickTab(String tabName) {
        driver.findElement(By.xpath("//nav[contains(@aria-label, 'dashboard')]//button[normalize-space()='"
                + tabName + "']")).click();
    }
}
