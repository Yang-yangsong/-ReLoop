package com.reloop.syy.user;

import org.apache.ibatis.annotations.*;
import java.util.List;

@Mapper
interface UserMapper {
    record User(long id,String username,String nickname,String role,boolean enabled) {}
    record Account(long id,String passwordHash) {}

    @Select("SELECT id,username,nickname,role,enabled FROM sys_user WHERE id=#{id}")
    User get(long id);

    @Select("SELECT id,password_hash FROM sys_user WHERE username=#{name}")
    Account account(String name);

    @Insert("INSERT INTO sys_user(username,nickname,password_hash,role) VALUES(#{name},#{nick},#{hash},#{role})")
    void create(String name,String nick,String hash,String role);

    @Update("UPDATE sys_user SET nickname=#{nick} WHERE id=#{id}")
    void edit(long id,String nick);

    @Update("UPDATE sys_user SET enabled=#{enabled} WHERE id=#{id} AND role='USER'")
    int status(long id,boolean enabled);

    @Select("SELECT id,username,nickname,role,enabled FROM sys_user ORDER BY id DESC LIMIT 100 OFFSET #{offset}")
    List<User> list(int offset);
}
