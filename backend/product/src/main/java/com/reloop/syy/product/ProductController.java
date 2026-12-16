package com.reloop.syy.product;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class ProductController {

  private final DeskMapper desk;
  private final ProductService service;
  private final ProductMapper db;

  ProductController(ProductService service, ProductMapper db, DeskMapper desk) {
    this.desk = desk;
    this.service = service;
    this.db = db;
  }

  @GetMapping("/productssyy")
  @Operation(summary = "按分类、名称、状态与价格查询，页码从 1 开始")
  public Api<List<ProductMapper.Product>> market(
    @RequestParam(required = false) String status,
    @RequestParam(required = false) Long categoryId,
    @RequestParam(required = false) String q,
    @RequestParam(required = false) BigDecimal min,
    @RequestParam(required = false) BigDecimal max,
    @RequestParam(defaultValue = "new") String sort,
    @RequestParam(defaultValue = "false") boolean mine,
    @RequestParam(required = false) Long sellerId,
    @RequestParam(defaultValue = "1") int page,
    @RequestParam(defaultValue = "24") int size
  ) {
    require(page >= 1 && page <= 100000 && size > 0 && size <= 60, 400, "分页参数无效");
    require(min == null || max == null || min.compareTo(max) <= 0, 400, "价格范围错误");
    if (!mine && status == null) status = "ON_SALE";
    if (!mine && !"ON_SALE".equals(status)) Identity.checkAdmin();
    if (mine) sellerId = Identity.id();
    return ok(db.list(status, sellerId, categoryId, q, min, max, sort, size, (page - 1) * size));
  }

  record MarketPage(List<ProductMapper.Product> items, boolean hasMore, long total) {}

  @GetMapping("/productssyy/page")
  @Operation(summary = "返回当前页在售商品和筛选后的总件数")
  @org.springframework.transaction.annotation.Transactional(readOnly = true)
  public Api<MarketPage> page(
    @RequestParam(required = false) Long categoryId,
    @RequestParam(required = false) String q,
    @RequestParam(defaultValue = "new") String sort,
    @RequestParam(defaultValue = "1") int page,
    @RequestParam(defaultValue = "12") int size
  ) {
    require(page >= 1 && page <= 100000 && size > 0 && size <= 60, 400, "分页参数无效");
    require(List.of("new", "low", "high").contains(sort), 400, "排序参数无效");
    long total = db.marketCount(categoryId, q);
    var rows = db.list("ON_SALE", null, categoryId, q, null, null, sort, size, (page - 1) * size);
    return ok(new MarketPage(rows, (long) page * size < total, total));
  }

  @GetMapping("/productssyy/showcase")
  @Operation(summary = "每种示意图选取一件在售商品，用于首页模型、场景和胶片")
  public Api<List<ProductMapper.Product>> showcase() {
    return ok(db.showcase());
  }

  @GetMapping("/productssyy/{id}")
  @Operation(summary = "查询商品详情")
  public Api<ProductMapper.Product> detail(@PathVariable long id) {
    var p = db.get(id);
    require(p != null, 404, "商品不存在");
    if (!List.of("ON_SALE", "LOCKED", "SOLD").contains(p.status())) require(
      Identity.admin() || Identity.id() == p.sellerId(),
      403,
      "未公开的商品"
    );
    return ok(p);
  }

  @PostMapping("/productssyy")
  @Operation(summary = "发布闲置，进入待审核队列")
  public Api<ProductMapper.Product> create(@Valid @RequestBody ProductService.Draft body) {
    service.checkSeller();
    return ok(service.publish(null, body));
  }

  @PutMapping("/productssyy/{id}")
  @Operation(summary = "卖家修改后重新送审")
  public Api<ProductMapper.Product> edit(
    @PathVariable long id,
    @Valid @RequestBody ProductService.Draft body
  ) {
    service.checkSeller();
    return ok(service.publish(id, body));
  }

  record Review(@NotNull Boolean approved, @Size(max = 240) String reason) {}

  @org.springframework.transaction.annotation.Transactional
  @PutMapping("/productssyy/{id}/audit")
  @Operation(summary = "管理员审核，通过上架或驳回下架")
  public Api<Void> audit(@PathVariable long id, @Valid @RequestBody Review body) {
    Identity.checkAdmin();
    require(db.audit(id, body.approved() ? "ON_SALE" : "OFFLINE") == 1, 409, "商品不在待审状态");
    String reason = body.reason() == null ? "" : body.reason().strip();
    desk.log(
      Identity.id(),
      body.approved() ? "APPROVE" : "REJECT",
      id,
      !body.approved() && reason.isEmpty() ? "请补全商品信息后重新提交" : reason
    );
    return ok(null);
  }

  @PutMapping("/productssyy/{id}/offline")
  @Operation(summary = "卖家下架商品")
  public Api<Void> offline(@PathVariable long id) {
    require(db.remove(id, Identity.id(), "OFFLINE") == 1, 409, "无法下架该商品");
    return ok(null);
  }

  @DeleteMapping("/productssyy/{id}")
  @Operation(summary = "卖家删除商品，保留历史数据")
  public Api<Void> delete(@PathVariable long id) {
    require(db.remove(id, Identity.id(), "DELETED") == 1, 409, "无法删除该商品");
    return ok(null);
  }

  record Category(@NotBlank @Size(max = 20) String name) {}

  @GetMapping("/categoriessyy")
  @Operation(summary = "全部商品分类")
  public Api<List<ProductMapper.Category>> categories() {
    return ok(db.categories());
  }

  @org.springframework.transaction.annotation.Transactional
  @PostMapping("/categoriessyy")
  @Operation(summary = "管理员新增分类")
  public Api<Void> category(@Valid @RequestBody Category body) {
    Identity.checkAdmin();
    db.category(body.name().strip());
    desk.log(Identity.id(), "CATEGORY", db.latest(), body.name().strip());
    return ok(null);
  }
}

@RestController
@RequestMapping("/internal/productssyy")
class TradeController {

  private final ProductService service;
  private final ProductMapper db;

  TradeController(ProductService service, ProductMapper db) {
    this.service = service;
    this.db = db;
  }

  @PostMapping("/{id}/lock/{key}")
  public ProductMapper.Snapshot lock(
    @PathVariable long id,
    @PathVariable String key,
    @RequestParam long buyer
  ) {
    return service.lock(id, key, buyer);
  }

  @GetMapping("/locks/{key}")
  public ProductMapper.Snapshot lookup(@PathVariable String key) {
    return db.lookup(key);
  }

  @PutMapping("/{id}/abort/{key}")
  public void abort(@PathVariable long id, @PathVariable String key, @RequestParam long buyer) {
    service.abort(id, key, buyer);
  }

  @PutMapping("/{id}/finish/{key}")
  public void finish(@PathVariable long id, @PathVariable String key, @RequestParam boolean sold) {
    service.finish(id, key, sold);
  }
}
