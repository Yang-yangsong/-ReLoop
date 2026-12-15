package com.reloop.syy.product;

import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
interface DeskMapper {
  record Event(
    long id,
    long actor,
    String action,
    long target,
    String detail,
    java.time.LocalDateTime createdAt
  ) {}

  @Insert(
    "INSERT INTO admin_event(actor,action,target,detail) VALUES(#{actor},#{action},#{target},#{detail})"
  )
  void log(long actor, String action, long target, String detail);

  @Select(
    "SELECT id,actor,action,target,detail,created_at FROM admin_event WHERE action!='RESUBMIT' AND id<#{before} ORDER BY id DESC LIMIT 25"
  )
  List<Event> logs(long before);

  record Counts(long pending, long listed, long posts, long reports) {}

  @Select(
    """
    SELECT (SELECT COUNT(*) FROM product WHERE status='PENDING') pending,
     (SELECT COUNT(*) FROM product WHERE status='ON_SALE') listed,
     (SELECT COUNT(*) FROM forum_post) posts,
     (SELECT COUNT(*) FROM content_report WHERE state='OPEN') reports
    """
  )
  Counts counts();

  @Select(
    ForumMapper.SELECT +
      " WHERE (#{topic}='' OR p.topic=#{topic}) AND (#{q}='' OR LOCATE(#{q},p.title)>0 OR LOCATE(#{q},p.author)>0 OR CAST(p.id AS CHAR)=#{q}) ORDER BY p.id DESC LIMIT 13 OFFSET #{offset}"
  )
  List<ForumMapper.Post> posts(String q, String topic, long viewer, int offset);

  record Report(
    long id,
    long reporter,
    String kind,
    long target,
    String title,
    String reason,
    String state,
    String decision,
    Long reviewer,
    LocalDateTime createdAt,
    LocalDateTime reviewedAt
  ) {}

  @Insert(
    "INSERT INTO content_report(reporter,kind,target,title,reason) VALUES(#{me},#{kind},#{target},#{title},#{reason})"
  )
  void report(long me, String kind, long target, String title, String reason);

  @Select(
    """
     SELECT id,reporter,kind,target,title,reason,state,decision,reviewer,created_at,reviewed_at
     FROM content_report WHERE (#{state}='' OR state=#{state}) AND (#{q}='' OR LOCATE(#{q},title)>0 OR LOCATE(#{q},reason)>0 OR CAST(id AS CHAR)=#{q})
     ORDER BY id DESC LIMIT 13 OFFSET #{offset}
    """
  )
  List<Report> reports(String state, String q, int offset);

  @Update(
    "UPDATE content_report SET reviewer=#{me},reviewed_at=NOW(3),state=#{state},decision=#{note} WHERE id=#{id} AND state='OPEN'"
  )
  int resolve(long me, long id, String state, String note);

  @Update("UPDATE product SET status='OFFLINE' WHERE id=#{id} AND status='ON_SALE'")
  int withdraw(long id);

  record Note(long target, String detail) {}

  @Select(
    """
     SELECT e.target,e.detail FROM admin_event e JOIN product p ON p.id=e.target
     WHERE p.seller_id=#{seller} AND p.status='OFFLINE' AND e.action IN ('REJECT','WITHDRAW')
     AND e.id=(SELECT MAX(s.id) FROM admin_event s WHERE s.target=e.target AND s.action IN ('APPROVE','REJECT','WITHDRAW','RESUBMIT'))
     ORDER BY e.id DESC LIMIT 60
    """
  )
  List<Note> notices(long seller);
}
