export async function openData(page) {
  const toggle = page.getByRole('button', { name: '自定义数据', exact: true })
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
}
