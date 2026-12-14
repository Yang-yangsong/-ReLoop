package com.reloop.syy.product;

import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
interface ForumMapper {
  record Post(
    long id,
    long authorId,
    String author,
    String topic,
    String title,
    String content,
    Long productId,
    LocalDateTime createdAt,
    long replies,
    long likes,
    boolean liked
  ) {}

  record Reply(long id, long authorId, String author, String content, LocalDateTime createdAt) {}

  String SELECT = """
  SELECT p.id,p.author_id,p.author,p.topic,p.title,p.content,p.product_id,p.created_at,
   (SELECT COUNT(*) FROM forum_reply WHERE post_id=p.id) replies,
   (SELECT COUNT(*) FROM forum_like WHERE post_id=p.id) likes,
   EXISTS(SELECT 1 FROM forum_like WHERE post_id=p.id AND user_id=#{viewer}) liked
  FROM forum_post p
  """;

  @Select(
    SELECT + " WHERE (#{topic} IS NULL OR p.topic=#{topic}) AND p.id < #{before} ORDER BY p.id DESC LIMIT 12"
  )
  List<Post> list(String topic, long before, long viewer);

  @Select(SELECT + " WHERE p.id=#{id}")
  Post get(long id, long viewer);

  @Select(
    "SELECT id,author_id,author,content,created_at FROM forum_reply WHERE post_id=#{id} AND id>#{after} ORDER BY id LIMIT 40"
  )
  List<Reply> replies(long id, long after);

  @Insert(
    """
    INSERT INTO forum_post(author_id,author,title,topic,content,product_id)
    VALUES(#{user},#{name},#{body.title},#{body.topic},#{body.content},#{body.productId})
    """
  )
  void create(long user, String name, ForumController.Draft body);

  @Select("SELECT LAST_INSERT_ID()")
  long latest();

  @Insert(
    "INSERT INTO forum_reply(post_id,author_id,author,content) VALUES(#{id},#{user},#{name},#{content})"
  )
  void reply(long id, long user, String name, String content);

  @Insert(
    "INSERT INTO forum_like(post_id,user_id) VALUES(#{id},#{user}) ON DUPLICATE KEY UPDATE user_id=user_id"
  )
  void like(long id, long user);

  @Delete("DELETE FROM forum_like WHERE post_id=#{id} AND user_id=#{user}")
  void unlike(long id, long user);

  @Delete("DELETE FROM forum_post WHERE id=#{id} AND (author_id=#{user} OR #{admin})")
  int delete(long id, long user, boolean admin);

  @Delete("DELETE FROM forum_reply WHERE post_id=#{id} AND id=#{reply} AND (author_id=#{user} OR #{admin})")
  int removeReply(long id, long reply, long user, boolean admin);
}
