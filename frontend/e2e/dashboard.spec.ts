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

/** Kéo ngang trên dải tổng quan, từ tỉ lệ `a` tới tỉ lệ `b` của bề rộng. */
async function dragOverview(page: Page, a: number, b: number) {
  const svg = (await page.locator('.overview').boundingBox())!
  const strip = { x: svg.x + 10, y: svg.y, width: svg.width - 20 } // trừ lề trong của dải
  await page.mouse.move(strip.x + strip.width * a, strip.y + 20)
  await page.mouse.down()
  await page.mouse.move(strip.x + strip.width * b, strip.y + 20, { steps: 8 })
  await page.mouse.up()
}

/** Phóng to phần cuối của khung thời gian. */
async function zoomToEnd(page: Page, reset = 'Xem lại cả') {
  await dragOverview(page, 0.8, 0.998)
  await expect(page.getByRole('button', { name: reset })).toBeVisible()
}

/** Tâm của số nằm trong ký hiệu cuối cùng của dòng. */
async function lastBadge(row: Locator) {
  const box = (await row.locator('.badge').last().boundingBox())!
  return [box.x + box.width / 2, box.y + box.height / 2] as const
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
  await expect.poll(total).toBe(500)
  await page.getByLabel('Khu vực').selectOption({ label: 'Khu vực Đông' })
  await expect(page.getByLabel('Nhóm').locator('option')).toHaveText(['Tất cả', 'Nhóm ICT Đông 1', 'Nhóm ICT Đông 2'])
  await page.getByLabel('Số lần nhập viện từ').fill('4')
  const counts = await page.locator('[data-admissions]').evaluateAll((cells) => cells.map((c) => Number((c as HTMLElement).dataset.admissions)))
  expect(Math.min(...counts)).toBe(4)
  const filtered = await callouts.allTextContents()
  await page.getByRole('button', { name: 'Lưu làm mặc định' }).click()
  await expect(page.getByText('Đã lưu bộ lọc')).toBeVisible()

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await login(page, 'luu-loc')
  await expect(callouts).toHaveText(filtered)
  await expect(page.getByRole('button', { name: '90 ngày' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Số lần nhập viện từ')).toHaveValue('4')
  await page.getByRole('button', { name: 'Đặt lại' }).click()
  await expect(page.getByLabel('Số lần nhập viện từ')).toHaveValue('')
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

test('phóng to được đoạn lịch sử cũ bằng kéo, bấm một chỗ và nút cũ hơn / mới hơn', async ({ page }) => {
  await openDashboard(page, 'cham')
  const range = page.locator('.view-label strong')
  /** Đọc hai ngày đầu, cuối đang ghi trên màn hình (năm 2016). */
  const read = async () =>
    (await range.textContent())!.split(' – ').map((t) => Date.UTC(2016, Number(t.slice(3, 5)) - 1, Number(t.slice(0, 2))) / 86_400_000)
  const first = Date.UTC(2016, 1, 19) / 86_400_000
  const last = Date.UTC(2016, 6, 19) / 86_400_000

  await dragOverview(page, 0.002, 0.2)
  let [start, end] = await read()
  expect(start).toBe(first)
  expect(end - start).toBeLessThan(35)
  await expect(page.getByRole('button', { name: 'Xem đoạn cũ hơn' })).toBeDisabled()
  await expect(page.locator('.tier-bottom .axis text').first()).toHaveText(/0[23]$/)

  // Nút mới hơn dời sang đoạn kế tiếp, liền mạch và cùng độ dài.
  await page.getByRole('button', { name: 'Xem đoạn mới hơn' }).click()
  const [nextStart, nextEnd] = await read()
  expect([nextStart, nextEnd - nextStart]).toEqual([end + 1, end - start])

  // Kéo ngoài khung thì vẽ khung mới; kéo hết dải thì về toàn bộ và lại kéo tiếp được.
  await dragOverview(page, 0.7, 0.9)
  ;[start, end] = await read()
  expect(start).toBeGreaterThan(nextEnd)
  await page.getByRole('button', { name: 'Xem lại cả 5 tháng' }).click()
  await expect(range).toHaveText('Tổng quan 5 tháng')
  await dragOverview(page, 0.001, 0.999)
  await expect(range).toHaveText('Tổng quan 5 tháng')

  // Bấm một chỗ: 30 ngày quanh đó; bấm sát mép vẫn đủ 30 ngày.
  await dragOverview(page, 0.3, 0.3)
  ;[start, end] = await read()
  expect(end - start).toBe(29)
  expect(Math.abs((start + end) / 2 - (first + 0.3 * (last - first)))).toBeLessThan(2)
  await dragOverview(page, 0.99, 0.99)
  expect(await read()).toEqual([last - 29, last])
})

test('mọi nút đều đọc được, kể cả khi rê chuột, khi đang chọn và khi bị khoá', async ({ page }) => {
  await openDashboard(page, 'quan-tri')
  /** Tương phản chữ/nền của phần tử theo WCAG. */
  const contrast = (button: Locator) =>
    button.evaluate((el) => {
      const luminance = (color: string) => {
        const [r, g, b] = color.match(/[\d.]+/g)!.map((v) => Number(v) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const style = getComputedStyle(el)
      const background = style.backgroundColor === 'rgba(0, 0, 0, 0)' ? 'rgb(255, 255, 255)' : style.backgroundColor
      const [low, high] = [luminance(style.color), luminance(background)].sort((a, b) => a - b)
      return (high + 0.05) / (low + 0.05)
    })
  /** Kiểm tra mọi nút đang hiện trên trang, lúc thường và lúc rê chuột. */
  const checkAll = async () => {
    const buttons = page.locator('button:visible:not(.patient), a.button:visible')
    expect(await buttons.count()).toBeGreaterThan(3)
    for (const button of await buttons.all()) {
      const name = await button.textContent()
      expect(await contrast(button), `${name}`).toBeGreaterThan(4.4)
      await button.hover({ force: true })
      expect(await contrast(button), `${name} khi rê chuột`).toBeGreaterThan(4.4)
    }
  }
  await page.locator('.tier-top .patient').first().click()
  await expect(page.locator('.event-title')).toBeVisible()
  await checkAll()
  await page.getByRole('button', { name: 'Đóng' }).click()
  await expect(page.locator('.panel')).toHaveCount(0)
  await zoomToEnd(page)
  await checkAll()
  await page.getByRole('link', { name: 'Quản trị' }).click()
  await expect(page.locator('.admin table')).toBeVisible()
  await checkAll()
})

/** Các đoạn chữ, tooltip và nhãn còn dấu tiếng Việt trên trang, trừ họ tên và tên riêng phòng khám. */
function vietnameseLeft(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    const vietnamese = /[À-ỹ]/
    const names = /^(Dr\.|Nurse) |Clinic$|^VI$|Ngôn ngữ/
    for (const el of document.querySelectorAll('body *:not(script)')) {
      const texts = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent!.trim())
      for (const name of ['title', 'aria-label', 'placeholder']) texts.push(el.getAttribute(name) ?? '')
      found.push(...texts.filter((text) => vietnamese.test(text) && !names.test(text)))
    }
    return found
  })
}

test('nút EN/VI dịch hết mọi trang, được nhớ, và giữ nguyên phần đang xem', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  expect(await vietnameseLeft(page)).toEqual([])
  await page.getByLabel('Username').fill('ngon-ngu')
  await page.getByLabel('Password').fill('sai-mat-khau')
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Incorrect username or password.')
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.locator('.timeline').first()).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.getByRole('button', { name: 'Save as default' }).click()
  await expect(page.getByText('Filters saved for')).toBeVisible()
  expect(await vietnameseLeft(page)).toEqual([])

  // Đủ bốn loại sự kiện trong bảng chi tiết, mở qua lịch sử của một người có cả ● và ■.
  await findRow(page, '.tier-bottom', 'Patient 95')
  await page.getByRole('button', { name: 'Patient 95', exact: true }).click()
  const seen = new Set<string>()
  for (let i = 0; i < 60 && seen.size < 4; i++) {
    const title = page.locator('.event-title h2')
    await expect(title).toBeVisible()
    seen.add((await title.textContent())!)
    expect(await vietnameseLeft(page)).toEqual([])
    const shown = await page.locator('.event-title p').textContent()
    await page.getByRole('button', { name: 'Previous event' }).click()
    await expect(page.locator('.event-title p')).not.toHaveText(shown!)
  }
  expect([...seen].sort()).toEqual(['Admission', 'Discharge', 'Mental health care', 'Physical care'])

  // Đổi về tiếng Việt khi đang phóng to và mở bảng: vẫn phóng to, vẫn mở bảng.
  await zoomToEnd(page, 'Show all')
  await page.getByRole('button', { name: 'VI', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Xem lại cả 5 tháng' })).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Chi tiết sự kiện' })).toBeVisible()
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible()
})

test('trang quản trị tiếng Anh không còn chữ tiếng Việt', async ({ page }) => {
  await openDashboard(page, 'quan-tri')
  // Thông báo đang hiện cũng phải đổi theo ngôn ngữ, kể cả tên tài khoản trong đó.
  await page.getByRole('button', { name: 'Lưu làm mặc định' }).click()
  await expect(page.getByText('Đã lưu bộ lọc cho tài khoản Quản trị viên')).toBeVisible()
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(page.getByText('Filters saved for Administrator')).toBeVisible()
  await expect(page.getByText('Filters saved for Administrator')).toBeHidden({ timeout: 8000 })
  await expect(page.locator('.account-user')).toHaveText('Administrator')
  await page.getByRole('link', { name: 'Admin' }).click()
  await expect(page.locator('.admin table')).toBeVisible()
  await page.getByRole('button', { name: 'Reset password' }).first().click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await vietnameseLeft(page)).toEqual([])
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
    expect(await row.locator('.count').evaluateAll((all) => all.map((c) => (c as SVGElement).dataset.label))).toEqual(counts)
    await expect(row.locator('.bracket text')).toHaveText(stays)
  }
})

test('ngày nhiều sự kiện: rê chuột hiện giờ tăng dần, bấm dòng nào mở đúng sự kiện đó', async ({ page, context }) => {
  await openDashboard(page, 'su-kien')
  await zoomToEnd(page)
  const row = await findRow(page, '.tier-bottom', 'Patient 95')
  await page.mouse.move(...(await lastBadge(row)))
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
  await page.touchscreen.tap(...(await lastBadge(row)))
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
    const index = Math.floor(area.height / 54) - 1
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
  for (const panelOpen of [false, true]) {
    for (const months of ['5 tháng', '12 tháng', '12 months']) {
      test(`nhãn không bị cắt hay đè nhau ở ${width}x${height}, ${months}${panelOpen ? ', mở bảng chi tiết' : ''}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await openDashboard(page, 'cham')
        const english = months === '12 months'
        if (english) await page.getByRole('button', { name: 'EN', exact: true }).click()
        await page.getByRole('button', { name: months, exact: true }).click()
        if (panelOpen) {
          await page.locator('.tier-top .patient').first().click()
          await expect(page.locator('.event-title')).toBeVisible()
        }
        expect(await layoutProblems(page)).toEqual([])
        await zoomToEnd(page, english ? 'Show all' : undefined)
        expect(await layoutProblems(page), 'phóng to').toEqual([])
      })
    }
  }
}

test('quản trị viên tạo, khoá tài khoản; nhân viên không vào được trang quản trị', async ({ page, browser }) => {
  await openDashboard(page, 'quan-tri')
  await page.getByRole('link', { name: 'Quản trị' }).click()
  await page.getByLabel('Tên đăng nhập').fill('nhan-vien-moi')
  await page.getByLabel('Tên hiển thị').fill('ĐD. Mới')
  // Mật khẩu 5 ký tự bị chặn, 6 ký tự là đủ.
  await page.getByLabel(/^Mật khẩu/).fill('12345')
  await page.getByLabel('Nhập lại mật khẩu').fill('12345')
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page.locator('input[name=password]:invalid')).toHaveCount(1)
  await page.getByLabel(/^Mật khẩu/).fill('123456')
  // Nhập lại khác nhau thì không tạo; sửa cho khớp thì tạo được.
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await expect(page.locator('input[name=password_again]:invalid')).toHaveCount(1)
  await expect(page.getByRole('row', { name: /nhan-vien-moi/ })).toHaveCount(0)
  await page.getByLabel('Nhập lại mật khẩu').fill('123456')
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
  await expect(page.getByRole('status')).toHaveText('Đã đổi mật khẩu của nhan-vien-moi.')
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

test('rê chuột vào một dòng không che mất số lần nhập viện', async ({ page }) => {
  await openDashboard(page, 'cham')
  await page.locator('.tier-top .patient').first().hover()
  // Tạm cho nhãn nhận chuột để hỏi trình duyệt phần tử nào đang nằm trên cùng.
  const onTop = await page.locator('.tier-top .group span').first().evaluate((label) => {
    const group = label.parentElement!
    group.style.pointerEvents = 'auto'
    const box = label.getBoundingClientRect()
    return group.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
  })
  expect(onTop).toBe(true)
})
