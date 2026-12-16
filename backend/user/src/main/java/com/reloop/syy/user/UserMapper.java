package com.reloop.syy.user;

import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
interface UserMapper {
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
    "SELECT id,actor,action,target,detail,created_at FROM admin_event WHERE id<#{before} ORDER BY id DESC LIMIT 25"
  )
  List<Event> logs(long before);

  record Counts(long total, long disabled, long today) {}

  @Select(
    "SELECT COUNT(*) total,COALESCE(SUM(enabled=0),0) disabled,COALESCE(SUM(created_at>=CURDATE()),0) today FROM sys_user"
  )
  Counts counts();

  @Select(
    """
    SELECT id,username,nickname,role,enabled,created_at FROM sys_user
    WHERE (#{q}='' OR LOCATE(#{q},username)>0 OR LOCATE(#{q},nickname)>0 OR CAST(id AS CHAR)=#{q})
    AND (#{state}='' OR (#{state}='ACTIVE' AND enabled=1) OR (#{state}='DISABLED' AND enabled=0) OR (#{state}='ADMIN' AND role='ADMIN') OR (#{state}='TODAY' AND created_at>=CURDATE()))
    ORDER BY id DESC LIMIT 13 OFFSET #{offset}
    """
  )
  List<User> search(String q, String state, int offset);

  record User(long id, String username, String nickname, String role, boolean enabled, java.time.LocalDateTime createdAt) {}

  record Account(long id, String passwordHash) {}

  @Select("SELECT id,username,nickname,role,enabled,created_at FROM sys_user WHERE id=#{id}")
  User get(long id);

  @Select("SELECT id,password_hash FROM sys_user WHERE username=#{name}")
  Account account(String name);

  @Select("SELECT u.id,u.password_hash FROM verified_mail m JOIN sys_user u ON u.id=m.user_id WHERE m.email=#{email}")
  Account accountByEmail(String email);

  @Select("SELECT COUNT(*) FROM verified_mail WHERE email=#{email}")
  int hasEmail(String email);

  @Insert("INSERT INTO verified_mail(user_id,email) SELECT id,#{email} FROM sys_user WHERE username=#{name}")
  int bindEmail(String name, String email);

  @Insert(
    "INSERT INTO sys_user(username,nickname,password_hash,role) VALUES(#{name},#{nick},#{hash},#{role})"
  )
  void create(String name, String nick, String hash, String role);

  @Update("UPDATE sys_user SET nickname=#{nick} WHERE id=#{id}")
  void edit(long id, String nick);

  @Update("UPDATE sys_user SET enabled=#{enabled} WHERE id=#{id} AND role='USER' AND enabled!=#{enabled}")
  int status(long id, boolean enabled);

  @Select(
    "SELECT id,username,nickname,role,enabled,created_at FROM sys_user ORDER BY id DESC LIMIT 100 OFFSET #{offset}"
  )
  List<User> list(int offset);
}
