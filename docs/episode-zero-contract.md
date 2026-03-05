# Episode 0 Contract (Server)

서버의 회차 번호 계약은 `0`을 유효한 값으로 허용하며, 의미는 `프롤로그`다. 따라서 서버 타입/검증/DTO/리포지토리 매핑에서는 `episodeNumber`, `firstEpisode`, `lastEpisode`, `startEpisode`, `endEpisode`에서 `0`을 절대 `null`이나 falsy-missing으로 치환하면 안 된다. 의미 구분은 `undefined`(미전달), `null`(명시적 해제), `0`(유효한 프롤로그 회차), `1+`(일반 회차)로 유지한다. 프론트는 표시 형식(예: “프롤로그”)을 자유롭게 처리할 수 있지만, 서버는 저장/조회/검색/변경이력 경로 전반에서 숫자 `0`을 손실 없이 전달해야 한다.
