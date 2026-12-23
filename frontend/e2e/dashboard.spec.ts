// Kiểm thử như người dùng thật: đăng nhập, lọc, lưu, đổi ưu tiên, phóng to, mở chi tiết, quản trị.
import { expect, test, type Locator, type Page } from '@playwright/test'

const PASSWORD = 'mat-khau-e2e'

/** Đăng nhập và chờ trang chính hiện ra. */
async function login(page: Page, username: string, password = PASSWORD) {
  await page.getByLabel('Tên đăng nhập').fill(username)
  await page.getByLabel('Mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
}

/** Mở dashboard với một tài khoản. */
async function openDashboard(page: Page, username: string) {
  await page.goto('/')
  await login(page, username)
  await expect(page.locator('.timeline').first()).toBeVisible()
}

/** Cuộn một tầng tới khi thấy dòng của bệnh nhân. */
async function findRow(page: Page, tier: string, code: string): Promise<Locator> {
  const row = page.locator(`${tier} [data-patient="${code}"]`)
  const body = page.locator(`${tier} .table-body`)
  for (let top = 0; ; top += 200) {
    const past = await body.evaluate((el, y) => {
      el.scrollTop = y
      return y > el.scrollHeight
    }, top)
    expect(past, `không tìm thấy ${code}`).toBe(false)
    await page.waitForTimeout(50) // chờ dựng lại các dòng trong vùng cuộn mới
    if (await row.count()) break
  }
  await row.scrollIntoViewIfNeeded()
  return row
}

/** Kéo tay nắm trái của khung đỏ để chỉ xem phần cuối. */
async function zoomToEnd(page: Page) {
  const handle = (await page.locator('.brush .handle--w').boundingBox())!
  const frame = (await page.locator('.brush .selection').boundingBox())!
  await page.mouse.move(handle.x + 5, handle.y + 20)
  await page.mouse.down()
  await page.mouse.move(frame.x + frame.width * 0.8, handle.y + 20, { steps: 8 })
  await page.mouse.up()
  await expect(page.getByText('Đang phóng to')).toBeVisible()
}

test('lọc, lưu làm mặc định, đăng nhập lại vẫn còn, rồi đặt lại', async ({ page }) => {
  await page.goto('/')
  await login(page, 'luu-loc', 'sai-mat-khau')
  await expect(page.getByRole('alert')).toHaveText('Tên đăng nhập hoặc mật khẩu không đúng.')
  await login(page, 'luu-loc')
  const callouts = page.getByTestId('callout')
  const total = async () => (await callouts.allTextContents()).reduce((sum, text) => sum + Number(text), 0)
  await expect(callouts).toHaveCount(2)
  const initial = await total()

  await page.getByRole('button', { name: '90 ngày' }).click()
  await expect.poll(total).toBe(200)
  await page.getByLabel('Khu vực').selectOption({ label: 'Khu vực Đông' })
  await expect(page.getByLabel('Nhóm').locator('option')).toHaveText(['Tất cả', 'Nhóm ICT Đông 1', 'Nhóm ICT Đông 2'])
  await page.getByLabel('Từ 3 lần nhập viện').check()
  const filtered = await callouts.allTextContents()
  await page.getByRole('button', { name: 'Lưu làm mặc định' }).click()
  await expect(page.getByText('Đã lưu bộ lọc')).toBeVisible()

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await login(page, 'luu-loc')
  await expect(callouts).toHaveText(filtered)
  await expect(page.getByRole('button', { name: '90 ngày' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Đặt lại' }).click()
  expect(await total()).toBe(initial)
})

test('đổi cột ưu tiên được nhớ; phóng to không đổi số lần nhập viện hay thứ tự', async ({ page }) => {
  await openDashboard(page, 'uu-tien')
  /** Đọc (mã, số lần, LOS) các dòng đang hiện của tầng dưới. */
  const read = () =>
    page.locator('.tier-bottom .row').evaluateAll((rows) =>
      rows.map((row) => ({
        code: row.querySelector('.patient')!.textContent,
        admissions: Number(row.querySelector<HTMLElement>('[data-admissions]')!.dataset.admissions),
        los: Number(row.querySelector<HTMLElement>('[data-los]')!.dataset.los),
      })),
    )
  const byAdmissions = await read()
  expect(byAdmissions).toEqual(byAdmissions.toSorted((a, b) => b.admissions - a.admissions || b.los - a.los))
  await zoomToEnd(page)
  expect(await read()).toEqual(byAdmissions)

  await page.getByRole('button', { name: 'LOS', exact: true }).click()
  const byLos = await read()
  expect(byLos).toEqual(byLos.toSorted((a, b) => b.los - a.los || b.admissions - a.admissions))
  expect(byLos).not.toEqual(byAdmissions)
  await page.reload()
  await expect(page.getByRole('button', { name: 'LOS', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '12 tháng' }).click()
  await expect(page.getByText('(12 tháng)').first()).toBeVisible()
})

test('ba bệnh nhân theo slide có đúng ngoặc và số lần chăm sóc', async ({ page }) => {
  await openDashboard(page, 'cham')
  const expected = {
    'Patient 64': { counts: ['22* ●', '73 ●'], stays: ['21 ngày'] },
    'Patient 103': { counts: ['2 ●', '7 ●', '19 ●', '6 ●'], stays: ['10 ngày', '7 ngày', '6 ngày'] },
    'Patient 191': { counts: ['10* ●', '3 ■', '0'], stays: ['30 ngày'] },
  }
  for (const [code, { counts, stays }] of Object.entries(expected)) {
    const row = await findRow(page, '.tier-top', code)
    await expect(row.locator('.count')).toHaveText(counts)
    await expect(row.locator('.bracket text')).toHaveText(stays)
  }
})

test('ngày nhiều sự kiện: rê chuột hiện giờ tăng dần, bấm dòng nào mở đúng sự kiện đó', async ({ page, context }) => {
  await openDashboard(page, 'su-kien')
  await zoomToEnd(page)
  const row = await findRow(page, '.tier-bottom', 'Patient 95')
  const badge = (await row.locator('.badge').last().boundingBox())!
  await page.mouse.move(badge.x - 4, badge.y + 9)
  const items = page.getByRole('menuitem')
  await expect(items.nth(1)).toBeVisible()
  const times = (await items.allTextContents()).map((t) => t.trim())
  expect(times).toEqual(times.toSorted())
  await items.nth(1).click()

  const panel = page.getByRole('complementary', { name: 'Chi tiết sự kiện' })
  await expect(panel.locator('.event-title p')).toContainText(times[1])
  await expect(row.locator('.ring-selected')).toBeVisible()
  await panel.getByRole('button', { name: 'Sự kiện trước' }).click()
  await expect(panel.locator('.event-title p')).toContainText(times[0])

  const [separate] = await Promise.all([context.waitForEvent('page'), panel.getByRole('link', { name: 'Mở trang riêng' }).click()])
  await expect(separate).toHaveURL(/\/su-kien\/\d+$/)
  await expect(separate.locator('.event-title p')).toContainText(times[0])
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
})

test('màn hình chạm: chạm vào ngày nhiều sự kiện thì khung chọn giữ nguyên để bấm', async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 1024, height: 1366 } })
  const page = await context.newPage()
  await openDashboard(page, 'cham')
  const row = await findRow(page, '.tier-bottom', 'Patient 95')
  const badge = (await row.locator('.badge').last().boundingBox())!
  await page.touchscreen.tap(badge.x - 4, badge.y + 9)
  await page.waitForTimeout(400)
  await page.getByRole('menuitem').first().tap()
  await expect(page.getByRole('complementary', { name: 'Chi tiết sự kiện' })).toBeVisible()
  await context.close()
})

for (const [name, width, height] of [['lớn', 1600, 1000], ['laptop', 1366, 768], ['máy tính bảng', 1024, 1366]] as const) {
  test(`mở bảng chi tiết trên màn hình ${name} vẫn thấy chấm đang xem, kể cả ở dòng cuối`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openDashboard(page, 'cham')
    const panel = page.getByRole('complementary', { name: 'Chi tiết sự kiện' })
    const ring = page.locator('.ring-selected')
    const body = page.locator('.tier-bottom .table-body')
    const area = (await body.boundingBox())!
    // Dòng cuối cùng còn hiện trọn vẹn trong tầng dưới.
    const index = Math.floor(area.height / 46) - 1
    for (const [selector, row] of [['.tier-top', 0], ['.tier-bottom', index]] as const) {
      const tier = page.locator(`${selector} .table-body`)
      await tier.locator('.patient').nth(row).click()
      await expect(panel.locator('.event-title')).toBeVisible()
      /** Vòng khoanh nằm trọn trong bảng, trong màn hình và không bị bảng chi tiết che. */
      const shown = async () => {
        const [r, t, p] = [(await ring.boundingBox())!, (await tier.boundingBox())!, (await panel.boundingBox())!]
        return r.y >= t.y && r.y + r.height <= Math.min(t.y + t.height, height) && r.x + r.width < p.x
      }
      await expect.poll(shown).toBe(true)
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
    }
  })
}

test('bấm nhanh nút sự kiện trước không bị sót bước khi mạng chậm', async ({ page }) => {
  await openDashboard(page, 'cham')
  await page.route('**/api/events/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300))
    await route.continue()
  })
  await page.getByRole('button', { name: 'Patient 103' }).click()
  const back = page.getByRole('button', { name: 'Sự kiện trước' })
  for (let i = 0; i < 4; i++) await back.click()
  // Lùi 4 bước từ 18/07: 14/07, 07/07, 01/07, 30/06.
  await expect(page.locator('.event-title p')).toContainText('30/06/2016')
})

/** Tìm nhãn bị cắt hoặc đè nhau ở trục và trong mọi dòng của hai tầng (tự cuộn từ đầu tới cuối). */
async function layoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const problems = new Set<string>()
    /** Kiểm tra một hàng nhãn nằm trong khung chứa và không đè nhau. */
    const check = (name: string, frame: Element, texts: Element[]) => {
      const area = frame.getBoundingClientRect()
      const boxes = texts.map((t) => t.getBoundingClientRect()).sort((a, b) => a.left - b.left)
      boxes.forEach((box, i) => {
        if (box.left < area.left - 1 || box.right > area.right + 1) problems.add(`${name}: nhãn bị cắt`)
        if (i > 0 && box.left < boxes[i - 1].right - 1) problems.add(`${name}: nhãn đè nhau`)
      })
    }
    for (const svg of document.querySelectorAll('.overview, .axis')) check(svg.classList[0], svg, [...svg.querySelectorAll('text')])
    for (const body of document.querySelectorAll('.table-body')) {
      for (let top = 0; top <= body.scrollHeight; top += body.clientHeight) {
        body.scrollTop = top
        await new Promise((resolve) => setTimeout(resolve, 40))
        for (const svg of body.querySelectorAll<SVGElement>('.timeline')) {
          check(`${svg.dataset.patient} số lần`, svg, [...svg.querySelectorAll('.count')])
          check(`${svg.dataset.patient} ngoặc`, svg, [...svg.querySelectorAll('.bracket text')])
        }
      }
    }
    return [...problems]
  })
}

for (const [width, height] of [[1600, 1000], [1366, 768], [1024, 1366]] as const) {
  test(`nhãn không bị cắt hay đè nhau ở ${width}x${height}, kể cả khi mở bảng, 12 tháng và phóng to`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await openDashboard(page, 'cham')
    for (const panelOpen of [false, true]) {
      if (panelOpen) {
        await page.locator('.tier-top .patient').first().click()
        await expect(page.locator('.event-title')).toBeVisible()
      }
      for (const months of ['5 tháng', '12 tháng']) {
        await page.getByRole('button', { name: months, exact: true }).click()
        expect(await layoutProblems(page), `${months}, bảng mở: ${panelOpen}`).toEqual([])
        await zoomToEnd(page)
        expect(await layoutProblems(page), `${months} phóng to, bảng mở: ${panelOpen}`).toEqual([])
        await page.getByRole('button', { name: `Xem lại cả ${months}` }).click()
      }
    }
  })
}

test('quản trị viên tạo, khoá tài khoản; nhân viên không vào được trang quản trị', async ({ page, browser }) => {
  await openDashboard(page, 'quan-tri')
  await page.getByRole('link', { name: 'Quản trị' }).click()
  await page.getByLabel('Tên đăng nhập').fill('nhan-vien-moi')
  await page.getByLabel('Tên hiển thị').fill('ĐD. Mới')
  // Mật khẩu 5 ký tự bị chặn, 6 ký tự là đủ.
  await page.getByLabel('Mật khẩu').fill('12345')
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page.locator('input[name=password]:invalid')).toHaveCount(1)
  await page.getByLabel('Mật khẩu').fill('123456')
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page.getByRole('status')).toHaveText('Đã tạo tài khoản nhan-vien-moi.')

  const other = await (await browser.newContext()).newPage()
  await other.goto('/quan-tri')
  await login(other, 'nhan-vien-moi', '123456')
  await expect(other.locator('.timeline').first()).toBeVisible()
  await expect(other).toHaveURL('/')
  await expect(other.getByRole('link', { name: 'Quản trị' })).toHaveCount(0)

  const row = page.getByRole('row', { name: /nhan-vien-moi/ })
  await row.getByRole('button', { name: 'Đặt lại mật khẩu' }).click()
  await page.getByLabel('Mật khẩu mới').fill('654321')
  await page.getByRole('button', { name: 'Đổi mật khẩu' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await other.reload()
  await login(other, 'nhan-vien-moi', '654321')
  await expect(other.locator('.timeline').first()).toBeVisible()

  await row.getByRole('button', { name: 'Khoá' }).click()
  await expect(row).toContainText('Đã khoá')
  await other.reload()
  await expect(other.getByRole('button', { name: 'Đăng nhập' })).toBeVisible()

  await row.getByRole('button', { name: 'Xoá' }).click()
  await page.getByRole('button', { name: 'Xoá tài khoản' }).click()
  await expect(row).toHaveCount(0)
})
