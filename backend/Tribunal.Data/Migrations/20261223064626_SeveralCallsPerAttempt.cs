using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Tribunal.Data.Migrations
{
    /// <inheritdoc />
    public partial class SeveralCallsPerAttempt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_model_calls",
                table: "model_calls");

            migrationBuilder.AddColumn<string>(
                name: "id",
                table: "model_calls",
                type: "text",
                nullable: true);

            // Every attempt had one call until now, and this is the id it was shown with.
            migrationBuilder.Sql("update model_calls set id = agent_id || '-' || attempt");

            migrationBuilder.AlterColumn<string>(
                name: "id",
                table: "model_calls",
                type: "text",
                nullable: false);

            migrationBuilder.AddPrimaryKey(
                name: "PK_model_calls",
                table: "model_calls",
                columns: new[] { "trial_id", "id" });
        }

        /// <summary>Fails when an attempt has several calls, because going back would lose their record.</summary>
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "PK_model_calls",
                table: "model_calls");

            migrationBuilder.DropColumn(
                name: "id",
                table: "model_calls");

            migrationBuilder.AddPrimaryKey(
                name: "PK_model_calls",
                table: "model_calls",
                columns: new[] { "trial_id", "agent_id", "attempt" });
        }
    }
}
