output "region" {
  value = var.region
}

output "rds_host" {
  value = try(huaweicloud_rds_instance.pg.private_ips[0], "")
}

output "rds_port" {
  value = 5432
}

output "redis_host" {
  value = try(huaweicloud_dcs_instance.redis.ip, "")
}

output "redis_port" {
  value = huaweicloud_dcs_instance.redis.port
}

output "obs_bucket" {
  value = huaweicloud_obs_bucket.artifacts.bucket
}

output "obs_endpoint" {
  value = "https://obs.${var.region}.myhuaweicloud.com"
}
