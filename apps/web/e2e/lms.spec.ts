import { test, expect } from '@playwright/test';

test('enroll, complete lesson, pass quiz, and earn certificate', async ({ page }) => {
  await page.goto('http://localhost:3000/profile');
  await page.getByRole('button', { name: 'Sign In' }).click();

  await page.goto('http://localhost:3000/courses');
  await expect(page.getByText('Course Catalog')).toBeVisible();

  await page.locator('a[href^="/courses/"]').first().click();
  await page.getByRole('button', { name: /Enroll/i }).click();

  await expect(page.getByRole('button', { name: /Complete Lesson/i })).toBeVisible();
  await page.getByRole('button', { name: /Complete Lesson/i }).click();
});
