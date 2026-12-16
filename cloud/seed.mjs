// Read only the public fixtures tracked with the course project.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const read = (file) => readFileSync("database/" + file + ".sql", "utf8");
const sql = [
  "INSERT INTO users(id,username,nickname) VALUES (1,'studio','转场编辑部'),(2,'mori','森森'),(3,'tang','小唐'),(4,'nana','南南');",
  "INSERT INTO categories VALUES (1,'数码'),(2,'书籍'),(3,'生活'),(4,'运动'),(5,'穿搭'),(6,'兴趣'),(7,'影像');",
];
const quote = (s) => "'" + s.replaceAll("'", "''") + "'";
for (const row of (read("schema") + "\n" + read("collection")).split("\n")) {
  const m = row
    .trim()
    .replace(/ (?:seller|category|title|note|price|image|quality|location)(?=,)/g, "")
    .match(/^(?:\(\d+,|SELECT )(\d+),(\d+),'([^']+)','([^']+)',([0-9.]+),'(\w+)','([^']+)','([^']+)'/);
  if (m)
    sql.push(
      "INSERT INTO products(sellerId,categoryId,name,description,price,image,quality,location,status,sample) VALUES (" +
        m.slice(1).map(quote).join(",") +
        ",'ON_SALE',1);",
    );
}
assert.equal(sql.length, 28);
for (const row of read("forum").split("\n")) {
  const post = row.trim().match(/^\((\d+,\d+),'[^']+',('[^']+','[^']+','[^']+',(?:\d+|NULL))\)/);
  const reply = row.trim().match(/^\((\d+,\d+,\d+),'[^']+',('[^']+')\)/);
  if (post)
    sql.push(
      "INSERT INTO posts(id,authorId,topic,title,content,productId) VALUES (" +
        post[1] +
        "," +
        post[2] +
        ");",
    );
  if (reply)
    sql.push("INSERT INTO replies(id,postId,authorId,content) VALUES (" + reply[1] + "," + reply[2] + ");");
}
assert.equal(sql.length, 38);
writeFileSync(".runtime/cloud/public.sql", sql.join("\n"));
