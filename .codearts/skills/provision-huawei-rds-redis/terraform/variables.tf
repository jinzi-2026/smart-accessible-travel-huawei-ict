variable "region" {
  description = "Huawei Cloud Region (aligned with ModelArts MaaS cn-southwest-2)"
  type        = string
  default     = "cn-southwest-2"
}

variable "allowed_ingress_cidr" {
  description = "Allowed ingress CIDR for app port 8080 (restrict to ELB / VPC / admin CIDR in production)"
  type        = string
  default     = "192.168.0.0/16"
}

variable "prefix" {
  description = "Naming prefix for provisioned Huawei Cloud resources"
  type        = string
  default     = "smart-travel-ict"
}

variable "rds_flavor" {
  description = "Huawei Cloud RDS PostgreSQL flavor"
  type        = string
  default     = "rds.pg.n1.large.2"
}

variable "redis_flavor" {
  description = "Huawei Cloud DCS Redis flavor"
  type        = string
  default     = "redis.single.xu1.tiny.128"
}

variable "db_password" {
  description = "RDS PostgreSQL root password (inject via TF_VAR_db_password)"
  type        = string
  sensitive   = true
}

variable "redis_password" {
  description = "DCS Redis access password (inject via TF_VAR_redis_password)"
  type        = string
  sensitive   = true
}
