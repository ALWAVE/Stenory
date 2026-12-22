using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Stenory.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class GuestAnalysisQuota : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "GuestAnalysis",
                columns: table => new
                {
                    Id = table.Column<string>(type: "text", nullable: false),
                    Network = table.Column<string>(type: "text", nullable: false),
                    Started = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    MeetingId = table.Column<Guid>(type: "uuid", nullable: false),
                    Transcript = table.Column<string>(type: "text", nullable: true),
                    Result = table.Column<string>(type: "text", nullable: true),
                    Error = table.Column<string>(type: "text", nullable: true),
                    Claimed = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GuestAnalysis", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_GuestAnalysis_Started",
                table: "GuestAnalysis",
                column: "Started");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GuestAnalysis");
        }
    }
}
