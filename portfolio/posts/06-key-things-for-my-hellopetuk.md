---
title: 07 Key things for my HelloPetuk
date: 2026-12-28
tags: [System Design]
summary: 
---
**Git repo:** [HelloPetuk](https://github.com/AshrafulAbedin/HelloPetuk)

1. **Redis:** For OTP, caching, sessions, and rate limiting—TTL controls OTP validity windows.
2. **Elasticsearch:** Inverted index (`term -> doc IDs`) + fuzzy matching so typos still resolve to relevant dishes/restaurants.
3. **MongoDB:** For flexible, customized orders (e.g., extra toppings, extra mayo, nested modifiers).
4. **PostgreSQL:** For ACID transactions, orders, payments, and core relational integrity.
5. **Cassandra:** For high-write courier GPS tracking with linear horizontal scaling across regions/services.
6. **Vector DB:** For semantic/taste similarity search over dish embeddings (e.g., *"dishes similar to smoky haleem"*).
7. **Neo4j:** For multi-hop relationship queries—fraud ring detection (shared devices/cards/addresses), referral graphs, and allergen/ingredient chains.