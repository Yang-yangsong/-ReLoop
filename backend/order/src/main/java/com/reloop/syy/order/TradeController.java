package com.reloop.syy.order;

import static com.reloop.syy.core.Api.*;

import com.reloop.syy.core.*;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/orderssyy")
class TradeController {

  private final TradeMapper db;
  private final TradeService service;

  TradeController(TradeMapper db, TradeService service) {
    this.db = db;
    this.service = service;
  }

  record Overview(TradeMapper.Summary summary, List<TradeMapper.Day> days) {}

  @GetMapping("/admin/summary")
  public Api<Overview> overview() {
    Identity.checkAdmin();
    return ok(new Overview(db.summary(), db.week()));
  }

  @GetMapping("/admin/search")
  public Api<List<TradeMapper.Trade>> search(
    @RequestParam(defaultValue = "") String q,
    @RequestParam(defaultValue = "") String state,
    @RequestParam(defaultValue = "1") int page
  ) {
    Identity.checkAdmin();
    require(page > 0 && page <= 100000 && q.length() <= 70, 400, "查询条件无效");
    return ok(db.search(q.strip(), state, (page - 1) * 12));
  }

  record Buy(@Positive long productId) {}

  @PostMapping
  @Operation(summary = "预订在售商品，金额取自锁定快照。重试时复用 Idempotency-Key")
  public Api<TradeMapper.Trade> create(
    @Valid @RequestBody Buy body,
    @RequestHeader(value = "Idempotency-Key", required = false) String key
  ) {
    if (key == null) key = UUID.randomUUID().toString();
    require(key.matches("[A-Za-z0-9_-]{1,64}"), 400, "请求标识无效");
    return ok(service.create(body.productId(), key));
  }

  @GetMapping("/{id}")
  @Operation(summary = "按订单号查询详情")
  public Api<TradeMapper.Trade> get(@PathVariable String id) {
    return ok(service.get(id));
  }

  @GetMapping
  @Operation(summary = "查询本人参与的订单，可按买卖方筛选")
  public Api<List<TradeMapper.Trade>> list(
    @RequestParam(required = false) Long buyerId,
    @RequestParam(required = false) Long sellerId,
    @RequestParam(defaultValue = "1") int page
  ) {
    require(page > 0 && page <= 100000, 400, "分页参数错误");
    return ok(db.list(Identity.admin(), Identity.id(), buyerId, sellerId, (page - 1) * 40));
  }

  @PutMapping("/{id}/confirm")
  @Operation(summary = "买家确认当面交易完成")
  public Api<TradeMapper.Trade> confirm(@PathVariable String id) {
    return ok(service.finish(id, true));
  }

  @PutMapping("/{id}/cancel")
  @Operation(summary = "交易双方取消待交易订单")
  public Api<TradeMapper.Trade> cancel(@PathVariable String id) {
    return ok(service.finish(id, false));
  }
}
