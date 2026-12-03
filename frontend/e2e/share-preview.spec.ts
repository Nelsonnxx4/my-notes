import { expect, test } from "./fixtures";

test("serves the editor preview to link readers before JavaScript runs", async ({ request }) => {
  for (const path of ["/", "/create"]) {
    const html = await (await request.get(path)).text();
    const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    expect(image).toBe("https://not-lify.vercel.app/images/editor-preview.png");
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain(`name="twitter:image" content="${image}"`);
    const response = await request.get(new URL(image!).pathname);
    expect(response.headers()["content-type"]).toContain("image/png");
    const png = await response.body();
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  }
});
