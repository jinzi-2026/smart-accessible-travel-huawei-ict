terraform {
  required_version = ">= 1.5.0"
  required_providers {
    huaweicloud = {
      source  = "huaweicloud/huaweicloud"
      version = ">= 1.65.0"
    }
  }
}

provider "huaweicloud" {
  region = var.region
}

data "huaweicloud_availability_zones" "az" {}

resource "huaweicloud_vpc" "main" {
  name = "${var.prefix}-vpc"
  cidr = "192.168.0.0/16"
}

resource "huaweicloud_vpc_subnet" "main" {
  name       = "${var.prefix}-subnet"
  cidr       = "192.168.10.0/24"
  gateway_ip = "192.168.10.1"
  vpc_id     = huaweicloud_vpc.main.id
}

resource "huaweicloud_networking_secgroup" "main" {
  name        = "${var.prefix}-sg"
  description = "Smart Accessible Travel Huawei ICT Security Group"
}

resource "huaweicloud_networking_secgroup_rule" "allow_app_http" {
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 8080
  port_range_max    = 8080
  remote_ip_prefix  = var.allowed_ingress_cidr
  security_group_id = huaweicloud_networking_secgroup.main.id
}

resource "huaweicloud_networking_secgroup_rule" "allow_rds_internal" {
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 5432
  port_range_max    = 5432
  remote_ip_prefix  = huaweicloud_vpc_subnet.main.cidr
  security_group_id = huaweicloud_networking_secgroup.main.id
}

resource "huaweicloud_networking_secgroup_rule" "allow_redis_internal" {
  direction         = "ingress"
  ethertype         = "IPv4"
  protocol          = "tcp"
  port_range_min    = 6379
  port_range_max    = 6379
  remote_ip_prefix  = huaweicloud_vpc_subnet.main.cidr
  security_group_id = huaweicloud_networking_secgroup.main.id
}

# 1. Huawei Cloud RDS (PostgreSQL 14) for rule catalog, verified facilities & 5-Agent audit trails
resource "huaweicloud_rds_instance" "pg" {
  name              = "${var.prefix}-rds-pg"
  flavor            = var.rds_flavor
  vpc_id            = huaweicloud_vpc.main.id
  subnet_id         = huaweicloud_vpc_subnet.main.id
  security_group_id = huaweicloud_networking_secgroup.main.id
  availability_zone = [data.huaweicloud_availability_zones.az.names[0]]

  db {
    type     = "PostgreSQL"
    version  = "14"
    port     = 5432
    password = var.db_password
  }

  volume {
    type = "CLOUDSSD"
    size = 40
  }
}

# 2. Huawei Cloud DCS Redis 6.0 for capability token TTL revocation & agent run cache
resource "huaweicloud_dcs_instance" "redis" {
  name               = "${var.prefix}-dcs-redis"
  engine             = "Redis"
  engine_version     = "6.0"
  capacity           = 0.125
  flavor             = var.redis_flavor
  vpc_id             = huaweicloud_vpc.main.id
  subnet_id          = huaweicloud_vpc_subnet.main.id
  availability_zones = [data.huaweicloud_availability_zones.az.names[0]]
  password           = var.redis_password
  port               = 6379
}

# 3. Huawei Cloud OBS bucket for anonymized audit reports & offline emergency kits
resource "huaweicloud_obs_bucket" "artifacts" {
  bucket        = "${var.prefix}-obs-${var.region}"
  acl           = "private"
  storage_class = "STANDARD"
  encryption    = true

  tags = {
    project = "smart-accessible-travel"
    track   = "huawei-ict-dual-track"
  }
}
