import grpc
from concurrent import futures
import calculator_pb2
import calculator_pb2_grpc
import math

class CalculatorServicer(calculator_pb2_grpc.CalculatorServicer):
    def Add(self, request, context):
        return calculator_pb2.Result(value=request.num1 + request.num2)

    def Multiply(self, request, context):
        return calculator_pb2.Result(value=request.num1 * request.num2)

    def SquareRoot(self, request, context):
        if request.value < 0:
            context.set_code(grpc.StatusCode.INVALID_ARGUMENT)
            context.set_details("Cannot take square root of negative number")
            return calculator_pb2.Result()
        return calculator_pb2.Result(value=math.sqrt(request.value))

def serve():
    server = grpc.server(futures.ThreadPoolExecutor(max_workers=10))
    calculator_pb2_grpc.add_CalculatorServicer_to_server(CalculatorServicer(), server)
    server.add_insecure_port("[::]:50051")
    server.start()
    print("Server started on port 50051")
    server.wait_for_termination()

if __name__ == "__main__":
    serve()
