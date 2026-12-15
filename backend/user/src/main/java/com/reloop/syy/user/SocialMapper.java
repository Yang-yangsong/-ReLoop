package com.reloop.syy.user;

import java.time.LocalDateTime;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
interface SocialMapper {
  record Person(
    long id,
    String nickname,
    String bio,
    int revision,
    long fans,
    long follows,
    boolean following
  ) {}

  record Message(
    long id,
    long sender,
    long recipient,
    String content,
    Long postId,
    LocalDateTime createdAt,
    boolean seen
  ) {}

  record Thread(
    long peer,
    String nickname,
    int revision,
    long lastId,
    String content,
    LocalDateTime createdAt,
    long unread
  ) {}

  String PEOPLE = """
  SELECT u.id,u.nickname,COALESCE(p.bio,'') bio,COALESCE(p.revision,0) revision,
    (SELECT COUNT(*) FROM campus_follow WHERE followed=u.id) fans,
    (SELECT COUNT(*) FROM campus_follow WHERE follower=u.id) follows,
    EXISTS(SELECT 1 FROM campus_follow WHERE follower=#{viewer} AND followed=u.id) following
  FROM sys_user u LEFT JOIN campus_profile p ON u.id=p.user_id WHERE u.enabled=1
  """;

  @Select(PEOPLE + " AND u.id=#{id}")
  Person profile(long viewer, long id);

  @Select(
    PEOPLE +
      """
      AND (#{q}='' OR LOCATE(#{q},u.nickname)>0 OR u.username=#{q})
      AND (#{fansOf} IS NULL OR EXISTS(SELECT 1 FROM campus_follow WHERE followed=#{fansOf} AND follower=u.id))
      AND (#{followsOf} IS NULL OR EXISTS(SELECT 1 FROM campus_follow WHERE follower=#{followsOf} AND followed=u.id))
      AND u.id < #{before} ORDER BY u.id DESC LIMIT 30
      """
  )
  List<Person> directory(long viewer, String q, Long fansOf, Long followsOf, long before);

  @Insert("INSERT INTO campus_profile(user_id,bio) VALUES(#{me},#{bio}) ON DUPLICATE KEY UPDATE bio=#{bio}")
  void bio(long me, String bio);

  @Insert(
    """
    INSERT INTO campus_profile(user_id,avatar,revision) VALUES(#{me},#{bytes},1)
    ON DUPLICATE KEY UPDATE avatar=#{bytes},revision=revision+1
    """
  )
  void avatar(long me, byte[] bytes);

  record Picture(byte[] avatar) {}

  @Select("SELECT avatar FROM campus_profile JOIN sys_user ON user_id=id WHERE id=#{id} AND enabled=1")
  Picture picture(long id);

  @Insert(
    "INSERT INTO campus_follow(follower,followed) VALUES(#{me},#{other}) ON DUPLICATE KEY UPDATE follower=follower"
  )
  void follow(long me, long other);

  @Delete("DELETE FROM campus_follow WHERE follower=#{me} AND followed=#{other}")
  void unfollow(long me, long other);

  String FIELDS = "id,sender,recipient,content,post_id,created_at,seen";

  @Select("SELECT " + FIELDS + " FROM direct_message WHERE sender=#{me} AND nonce=#{nonce}")
  Message sent(long me, String nonce);

  @Insert(
    """
    INSERT INTO direct_message(sender,recipient,content,post_id,nonce)
    VALUES(#{me},#{peer},#{content},#{postId},#{nonce}) ON DUPLICATE KEY UPDATE id=id
    """
  )
  void send(long me, long peer, String content, Long postId, String nonce);

  @Select(
    "SELECT " +
      FIELDS +
      " " +
      """
      FROM direct_message WHERE id < #{before} AND
       ((sender=#{me} AND recipient=#{peer}) OR (sender=#{peer} AND recipient=#{me}))
      ORDER BY id DESC LIMIT 40
      """
  )
  List<Message> history(long me, long peer, long before);

  @Select(
    """
    SELECT t.peer,u.nickname,COALESCE(p.revision,0) revision,t.last_id,m.content,m.created_at,t.unread
    FROM (SELECT IF(sender=#{me},recipient,sender) peer,MAX(id) last_id,
          SUM(recipient=#{me} AND seen=0) unread FROM direct_message
          WHERE sender=#{me} OR recipient=#{me} GROUP BY peer) t
    JOIN direct_message m ON m.id=t.last_id
    JOIN sys_user u ON t.peer=u.id LEFT JOIN campus_profile p ON t.peer=p.user_id
    ORDER BY t.last_id DESC LIMIT 100
    """
  )
  List<Thread> threads(long me);

  @Update(
    "UPDATE direct_message SET seen=1 WHERE sender=#{peer} AND recipient=#{me} AND id<=#{through} AND seen=0"
  )
  void read(long me, long peer, long through);

  @Select("SELECT COALESCE(MAX(id),0) FROM direct_message WHERE sender=#{me} OR recipient=#{me}")
  long latest(long me);
}
