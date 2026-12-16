package com.reloop.syy.product;

import static com.reloop.syy.core.Api.require;

import com.reloop.syy.core.Api;
import io.swagger.v3.oas.annotations.Operation;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.*;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/productssyy/images")
class ImageController {

  private final Path root = Path.of("uploads").toAbsolutePath();
  private final ProductService service;
  private final ForumMapper forum;

  ImageController(ProductService service, ForumMapper forum) {
    this.service = service;
    this.forum = forum;
  }

  @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  @Operation(summary = "上传照片或论坛 GIF，保留动图的帧延时和透明度")
  public synchronized Api<String> upload(@RequestParam MultipartFile file) throws IOException {
    service.checkSeller();
    if (MediaType.IMAGE_GIF_VALUE.equalsIgnoreCase(file.getContentType())) {
      require(file.getSize() <= 5 * 1024 * 1024, 413, "GIF 不能超过 5 MB");
      byte[] bytes = new ForumGif(file.getBytes()).render(false);
      Files.createDirectories(root);
      String key = UUID.randomUUID() + ".gif";
      Files.write(root.resolve(key), bytes, StandardOpenOption.CREATE_NEW);
      forum.upload(key, com.reloop.syy.core.Identity.id());
      return Api.ok(key);
    }
    try (var stream = ImageIO.createImageInputStream(file.getInputStream())) {
      var readers = ImageIO.getImageReaders(stream);
      require(readers.hasNext(), 400, "请选择 JPG 或 PNG 图片");
      var reader = readers.next();
      try {
        String type = reader.getFormatName();
        require("jpeg".equalsIgnoreCase(type) || "png".equalsIgnoreCase(type), 400, "仅支持 JPG 和 PNG");
        reader.setInput(stream);
        int w = reader.getWidth(0),
          h = reader.getHeight(0);
        require(w > 0 && h > 0 && (long) w * h <= 20000000 && Math.max(w, h) <= 10000, 400, "图片尺寸过大");
        double scale = Math.min(1, 1600.0 / Math.max(w, h));
        var image = new BufferedImage(
          Math.max(1, (int) (w * scale)),
          Math.max(1, (int) (h * scale)),
          BufferedImage.TYPE_INT_RGB
        );
        var params = reader.getDefaultReadParam();
        int sample = Math.max(1, Math.max(w, h) / 1600);
        params.setSourceSubsampling(sample, sample, 0, 0);
        var g = image.createGraphics();
        try {
          g.drawImage(
            reader.read(0, params),
            0,
            0,
            image.getWidth(),
            image.getHeight(),
            java.awt.Color.WHITE,
            null
          );
        } finally {
          g.dispose();
        }
        Files.createDirectories(root);
        String key = UUID.randomUUID() + ".jpg";
        ImageIO.write(image, "jpg", root.resolve(key).toFile());
        forum.upload(key, com.reloop.syy.core.Identity.id());
        return Api.ok(key);
      } finally {
        reader.dispose();
      }
    } catch (javax.imageio.IIOException ex) {
      throw new org.springframework.web.server.ResponseStatusException(HttpStatus.BAD_REQUEST, "图片损坏");
    }
  }

  @GetMapping("/{key}")
  @Operation(summary = "读取照片或论坛动图，可只取 GIF 首帧")
  public ResponseEntity<org.springframework.core.io.Resource> read(
    @PathVariable String key, @RequestParam(defaultValue = "false") boolean still
  ) throws IOException {
    require(key.matches("[a-f0-9-]{36}[.](jpg|gif)") && Files.isRegularFile(root.resolve(key)), 404, "找不到图片");
    boolean gif = key.endsWith(".gif");
    var path = root.resolve(key);
    org.springframework.core.io.Resource body = gif && still
      ? new org.springframework.core.io.ByteArrayResource(new ForumGif(Files.readAllBytes(path)).render(true))
      : new org.springframework.core.io.FileSystemResource(path);
    return ResponseEntity.ok().contentType(gif ? MediaType.IMAGE_GIF : MediaType.IMAGE_JPEG)
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'none'; sandbox").body(body);
  }
}
