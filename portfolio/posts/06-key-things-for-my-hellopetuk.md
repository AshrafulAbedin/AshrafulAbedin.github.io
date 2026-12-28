---
title: 06 Key things for my HelloPetuk
date: 2026-12-28
tags: [System Design]
summary: 
draft: true
---
**Git repo:** [HelloPetuk](https://github.com/AshrafulAbedin/HelloPetuk)

01. Used Redis: For OTP, Caching, Sessions, Rate Limiting. User will get OTP instance and TTL will decide the duration of it's validity

2. Elastic Search: Inverted Index ([Word to Token]-> IDs) + Fuzzy matching (If any spelling error occur, it renders to existing most matched things)

3. NoSQl (MongoDB): For customized order, like, Extra toppings, Extra Mayo etc

4. psql: For ACID transactions

5. Cassandra: For location tracking of the delivery man. Escepially for distributing loads in multiple services

6. VectorDB: For similarity search. Every dishes are considered as embedding, so whenever the dishes are closed to each other, they are considered to be connected. i.e. "Wanna take Salad? As u order Kacchi with Salad all the time."